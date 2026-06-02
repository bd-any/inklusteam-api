import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { Model, Types } from 'mongoose';
import { AuditService } from '../audit/audit.service';
import { Course, CourseDocument } from '../courses/schemas/course.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { GenerateCertificateDto } from './dto/generate-certificate.dto';
import { Certificate, CertificateDocument, CertificateStatus } from './schemas/certificate.schema';

@Injectable()
export class CertificatesService {
  constructor(
    @InjectModel(Certificate.name)
    private readonly certificateModel: Model<CertificateDocument>,
    @InjectModel(Course.name)
    private readonly courseModel: Model<CourseDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly auditService: AuditService,
  ) {}

  private buildCode(): string {
    return `ADUZ-${randomUUID().slice(0, 8).toUpperCase()}`;
  }

  async generate(dto: GenerateCertificateDto, issuerId: string) {
    const [course, student] = await Promise.all([
      this.courseModel.findById(dto.courseId).lean(),
      this.userModel.findById(dto.studentId).lean(),
    ]);

    if (!course || course.deletedAt) {
      throw new NotFoundException('Course not found');
    }

    if (!student || student.deletedAt) {
      throw new NotFoundException('Student not found');
    }

    const certificate = await this.certificateModel.create({
      code: this.buildCode(),
      courseId: new Types.ObjectId(dto.courseId),
      studentId: new Types.ObjectId(dto.studentId),
      issuedBy: new Types.ObjectId(issuerId),
      finalScore: dto.finalScore,
      status: CertificateStatus.Active,
      createdBy: new Types.ObjectId(issuerId),
      updatedBy: new Types.ObjectId(issuerId),
    });

    await this.auditService.log({
      actorId: issuerId,
      action: 'certificate.generated',
      entity: Certificate.name,
      entityId: certificate.id,
      metadata: { code: certificate.code, courseId: dto.courseId, studentId: dto.studentId },
    });

    return {
      ...certificate.toObject(),
      pdfReady: false,
      qrVerificationUrl: `/verify/${certificate.code}`,
    };
  }

  listMine(studentId: string) {
    return this.certificateModel
      .find({ studentId: new Types.ObjectId(studentId), deletedAt: null })
      .sort({ issuedAt: -1 })
      .lean();
  }

  async verify(code: string) {
    const certificate = await this.certificateModel.findOne({ code, deletedAt: null }).lean();
    if (!certificate) {
      return {
        valid: false,
        code,
      };
    }

    const [course, student] = await Promise.all([
      this.courseModel.findById(certificate.courseId).lean(),
      this.userModel.findById(certificate.studentId).lean(),
    ]);

    return {
      valid: certificate.status === CertificateStatus.Active,
      code: certificate.code,
      status: certificate.status,
      issuedAt: certificate.issuedAt,
      finalScore: certificate.finalScore,
      course: course
        ? {
            id: course._id.toString(),
            title: course.title,
          }
        : null,
      student: student
        ? {
            id: student._id.toString(),
            fullName: `${student.firstName} ${student.lastName}`.trim(),
          }
        : null,
    };
  }

  async revoke(certificateId: string, actorId: string) {
    const certificate = await this.certificateModel.findById(certificateId);
    if (!certificate || certificate.deletedAt) {
      throw new NotFoundException('Certificate not found');
    }

    certificate.status = CertificateStatus.Revoked;
    certificate.revokedAt = new Date();
    certificate.revokedBy = new Types.ObjectId(actorId);
    certificate.updatedBy = new Types.ObjectId(actorId);
    await certificate.save();

    await this.auditService.log({
      actorId,
      action: 'certificate.revoked',
      entity: Certificate.name,
      entityId: certificate.id,
      metadata: { code: certificate.code },
    });

    return certificate;
  }
}
