import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuditService } from '../audit/audit.service';
import { FilesService } from '../files/files.service';
import { ReviewLabReportDto } from './dto/review-lab-report.dto';
import { SubmitLabReportDto } from './dto/submit-lab-report.dto';
import { LabReport, LabReportDocument, LabReportStatus } from './schemas/lab-report.schema';

@Injectable()
export class LabsService {
  constructor(
    @InjectModel(LabReport.name)
    private readonly labReportModel: Model<LabReportDocument>,
    private readonly filesService: FilesService,
    private readonly auditService: AuditService,
  ) {}

  async submit(dto: SubmitLabReportDto, actor: AuthenticatedUser, file?: Express.Multer.File) {
    const report = await this.labReportModel.create({
      courseId: dto.courseId ? new Types.ObjectId(dto.courseId) : undefined,
      studentId: new Types.ObjectId(actor.sub),
      title: dto.title,
      labType: dto.labType,
      hypothesis: dto.hypothesis,
      notes: dto.notes,
      status: LabReportStatus.Submitted,
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    if (file) {
      const storedFile = await this.filesService.uploadFile(file, {
        folder: 'lab-reports',
        uploadedBy: actor.sub,
        relatedType: 'lab_report',
        relatedId: report.id,
      });
      report.fileId = storedFile._id as Types.ObjectId;
      report.fileUrl = this.filesService.getResolvedUrl(storedFile.storageKey, storedFile.url);
      await report.save();
    }

    await this.auditService.log({
      actorId: actor.sub,
      action: 'lab_report.submitted',
      entity: LabReport.name,
      entityId: report.id,
      metadata: { labType: report.labType, courseId: dto.courseId },
    });

    return report;
  }

  listMine(studentId: string) {
    return this.labReportModel
      .find({ studentId: new Types.ObjectId(studentId), deletedAt: null })
      .sort({ createdAt: -1 })
      .lean();
  }

  listSubmissions(courseId?: string) {
    const filter: Record<string, unknown> = { deletedAt: null };
    if (courseId) {
      filter.courseId = new Types.ObjectId(courseId);
    }
    return this.labReportModel.find(filter).sort({ createdAt: -1 }).lean();
  }

  async review(reportId: string, dto: ReviewLabReportDto, actor: AuthenticatedUser) {
    const report = await this.labReportModel.findById(reportId);
    if (!report || report.deletedAt) {
      throw new NotFoundException('Lab report not found');
    }

    report.status = dto.status ?? LabReportStatus.Reviewed;
    report.score = dto.score ?? report.score;
    report.teacherFeedback = dto.teacherFeedback ?? report.teacherFeedback;
    report.reviewedBy = new Types.ObjectId(actor.sub);
    report.reviewedAt = new Date();
    report.updatedBy = new Types.ObjectId(actor.sub);
    await report.save();

    await this.auditService.log({
      actorId: actor.sub,
      action: 'lab_report.reviewed',
      entity: LabReport.name,
      entityId: report.id,
      metadata: { score: report.score, status: report.status },
    });

    return report;
  }

  async precheck(reportId: string, actor: AuthenticatedUser) {
    const report = await this.labReportModel.findById(reportId);
    if (!report || report.deletedAt) {
      throw new NotFoundException('Lab report not found');
    }

    const notes = [report.hypothesis, report.notes].filter(Boolean).join(' ');
    const warnings = [
      !report.hypothesis ? 'Gipoteza bo‘limini to‘ldiring.' : '',
      notes.length < 120 ? 'Hisobot matni qisqa. Kuzatuv va xulosani kengaytiring.' : '',
      !report.fileId ? 'Fayl biriktirilmagan. PDF yoki taqdimot yuklash tavsiya etiladi.' : '',
    ].filter(Boolean);

    report.aiPrecheck = {
      mode: 'rule_based',
      warnings,
      recommendation:
        warnings.length > 0
          ? 'Hisobotni topshirishdan oldin ko‘rsatilgan bandlarni tekshiring.'
          : 'Hisobot asosiy tekshiruvlardan o‘tdi. O‘qituvchi bahosi yakuniy hisoblanadi.',
      checkedAt: new Date().toISOString(),
    };
    report.updatedBy = new Types.ObjectId(actor.sub);
    await report.save();

    return report.aiPrecheck;
  }
}
