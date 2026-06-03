import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuditService } from '../audit/audit.service';
import { FilesService } from '../files/files.service';
import { LinkLabTestDto } from './dto/link-lab-test.dto';
import { ReviewLabSubmissionDto } from './dto/review-lab-submission.dto';
import { ReviewLabReportDto } from './dto/review-lab-report.dto';
import { SubmitLabReportDto } from './dto/submit-lab-report.dto';
import { SubmitVirtualLabDto } from './dto/submit-virtual-lab.dto';
import { UpdateVirtualLabDto } from './dto/update-virtual-lab.dto';
import {
  LabSubmission,
  LabSubmissionDocument,
  LabSubmissionStatus,
} from './schemas/lab-submission.schema';
import { LabReport, LabReportDocument, LabReportStatus } from './schemas/lab-report.schema';
import { VirtualLab, VirtualLabDocument } from './schemas/virtual-lab.schema';

@Injectable()
export class LabsService {
  constructor(
    @InjectModel(LabReport.name)
    private readonly labReportModel: Model<LabReportDocument>,
    @InjectModel(VirtualLab.name)
    private readonly virtualLabModel: Model<VirtualLabDocument>,
    @InjectModel(LabSubmission.name)
    private readonly labSubmissionModel: Model<LabSubmissionDocument>,
    private readonly filesService: FilesService,
    private readonly auditService: AuditService,
  ) {}

  private serializeSubmission(submission?: LabSubmissionDocument | LabSubmission | null) {
    if (!submission) {
      return undefined;
    }

    const raw = ('toObject' in submission ? submission.toObject() : submission) as LabSubmission & {
      _id?: Types.ObjectId | string;
      id?: string;
    };

    return {
      ...raw,
      _id: raw._id?.toString?.() ?? raw._id,
      id: raw._id?.toString?.() ?? raw.id,
      labId: raw.labId?.toString?.() ?? raw.labId,
      studentId: raw.studentId?.toString?.() ?? raw.studentId,
      groupId: raw.groupId?.toString?.() ?? raw.groupId,
      reviewedBy: raw.reviewedBy?.toString?.() ?? raw.reviewedBy,
    };
  }

  private serializeLab(lab: VirtualLabDocument | VirtualLab, submission?: LabSubmissionDocument) {
    const raw = ('toObject' in lab ? lab.toObject() : lab) as VirtualLab & {
      _id?: Types.ObjectId | string;
      id?: string;
    };
    const latestSubmission = this.serializeSubmission(submission);

    return {
      ...raw,
      _id: raw._id?.toString?.() ?? raw._id,
      id: raw._id?.toString?.() ?? raw.id,
      courseId: raw.courseId?.toString?.() ?? raw.courseId,
      moduleId: raw.moduleId?.toString?.() ?? raw.moduleId,
      linkedTestId: raw.linkedTestId?.toString?.() ?? raw.linkedTestId,
      latestSubmission,
      studentStatus: latestSubmission?.status ?? 'not_started',
    };
  }

  private async getVirtualLabOrThrow(slugOrId: string) {
    const objectIdFilter = Types.ObjectId.isValid(slugOrId)
      ? [{ _id: new Types.ObjectId(slugOrId) }, { slug: slugOrId }]
      : [{ slug: slugOrId }];
    const lab = await this.virtualLabModel.findOne({
      deletedAt: null,
      $or: objectIdFilter,
    });

    if (!lab) {
      throw new NotFoundException('Virtual lab not found');
    }

    return lab;
  }

  private validateVirtualSubmission(dto: SubmitVirtualLabDto, status: LabSubmissionStatus) {
    if (status !== LabSubmissionStatus.Submitted) {
      return;
    }

    const hasInputValues = Object.keys(dto.inputValues ?? {}).length > 0;
    const hasResultRows = (dto.resultTable ?? []).length > 0;

    if (!hasInputValues && !hasResultRows) {
      throw new BadRequestException('Measurement values are required before submitting a lab');
    }

    if (!dto.conclusion?.trim()) {
      throw new BadRequestException('Conclusion is required before submitting a lab');
    }
  }

  async listVirtualLabs(actor: AuthenticatedUser) {
    const filter: Record<string, unknown> = { deletedAt: null };

    if (actor.roles.includes(Role.Student)) {
      filter.isPublished = true;
    }

    const labs = await this.virtualLabModel.find(filter).sort({ slug: 1 });

    if (!actor.roles.includes(Role.Student) || labs.length === 0) {
      return labs.map((lab) => this.serializeLab(lab));
    }

    const submissions = await this.labSubmissionModel
      .find({
        labId: { $in: labs.map((lab) => lab._id) },
        studentId: new Types.ObjectId(actor.sub),
        deletedAt: null,
      })
      .sort({ createdAt: -1 });
    const latestByLab = new Map<string, LabSubmissionDocument>();

    for (const submission of submissions) {
      const labId = submission.labId.toString();
      if (!latestByLab.has(labId)) {
        latestByLab.set(labId, submission);
      }
    }

    return labs.map((lab) => this.serializeLab(lab, latestByLab.get(lab.id)));
  }

  async getVirtualLab(slugOrId: string, actor: AuthenticatedUser) {
    const lab = await this.getVirtualLabOrThrow(slugOrId);

    if (actor.roles.includes(Role.Student) && !lab.isPublished) {
      throw new NotFoundException('Virtual lab not found');
    }

    const latestSubmission = actor.roles.includes(Role.Student)
      ? await this.labSubmissionModel
          .findOne({
            labId: lab._id,
            studentId: new Types.ObjectId(actor.sub),
            deletedAt: null,
          })
          .sort({ createdAt: -1 })
      : undefined;

    return this.serializeLab(lab, latestSubmission ?? undefined);
  }

  async updateVirtualLab(slugOrId: string, dto: UpdateVirtualLabDto, actor: AuthenticatedUser) {
    const lab = await this.getVirtualLabOrThrow(slugOrId);
    const objectIdFields = ['courseId', 'moduleId', 'linkedTestId'] as const;

    for (const field of objectIdFields) {
      if (dto[field] !== undefined) {
        lab[field] = dto[field] ? new Types.ObjectId(dto[field]) : undefined;
      }
    }

    const scalarFields = [
      'title',
      'shortDescription',
      'goal',
      'equipment',
      'theory',
      'safetyNotes',
      'procedureSteps',
      'controlQuestions',
      'parametersSchema',
      'resultSchema',
      'defaultValues',
      'isPublished',
    ] as const;

    for (const field of scalarFields) {
      if (dto[field] !== undefined) {
        lab[field] = dto[field] as never;
      }
    }

    lab.updatedBy = new Types.ObjectId(actor.sub);
    await lab.save();

    return this.serializeLab(lab);
  }

  async linkTest(slugOrId: string, dto: LinkLabTestDto, actor: AuthenticatedUser) {
    const lab = await this.getVirtualLabOrThrow(slugOrId);
    lab.linkedTestId = dto.linkedTestId ? new Types.ObjectId(dto.linkedTestId) : undefined;
    lab.updatedBy = new Types.ObjectId(actor.sub);
    await lab.save();

    await this.auditService.log({
      actorId: actor.sub,
      action: 'virtual_lab.linked_test',
      entity: VirtualLab.name,
      entityId: lab.id,
      metadata: { linkedTestId: dto.linkedTestId ?? null },
    });

    return this.serializeLab(lab);
  }

  async submitVirtualLab(slugOrId: string, dto: SubmitVirtualLabDto, actor: AuthenticatedUser) {
    const lab = await this.getVirtualLabOrThrow(slugOrId);

    if (!lab.isPublished) {
      throw new NotFoundException('Virtual lab not found');
    }

    const status = dto.status ?? LabSubmissionStatus.Submitted;
    this.validateVirtualSubmission(dto, status);

    const editableSubmission = await this.labSubmissionModel
      .findOne({
        labId: lab._id,
        studentId: new Types.ObjectId(actor.sub),
        status: { $in: [LabSubmissionStatus.InProgress, LabSubmissionStatus.NeedsRevision] },
        deletedAt: null,
      })
      .sort({ createdAt: -1 });

    const payload = {
      inputValues: dto.inputValues ?? {},
      calculatedValues: dto.calculatedValues ?? {},
      resultTable: dto.resultTable ?? [],
      conclusion: dto.conclusion,
      status,
      submittedAt: status === LabSubmissionStatus.Submitted ? new Date() : undefined,
      updatedBy: new Types.ObjectId(actor.sub),
    };

    const submission = editableSubmission
      ? Object.assign(editableSubmission, payload)
      : await this.labSubmissionModel.create({
          labId: lab._id,
          studentId: new Types.ObjectId(actor.sub),
          ...payload,
          createdBy: new Types.ObjectId(actor.sub),
        });

    if (editableSubmission) {
      await editableSubmission.save();
    }

    await this.auditService.log({
      actorId: actor.sub,
      action:
        status === LabSubmissionStatus.Submitted
          ? 'virtual_lab.submitted'
          : 'virtual_lab.saved',
      entity: LabSubmission.name,
      entityId: submission.id,
      metadata: { labId: lab.id, status },
    });

    return this.serializeSubmission(submission);
  }

  listOwnVirtualSubmissions(studentId: string) {
    return this.labSubmissionModel
      .find({ studentId: new Types.ObjectId(studentId), deletedAt: null })
      .sort({ createdAt: -1 })
      .lean();
  }

  async listVirtualLabSubmissions(slugOrId: string) {
    const lab = await this.getVirtualLabOrThrow(slugOrId);

    return this.labSubmissionModel
      .find({ labId: lab._id, deletedAt: null })
      .sort({ createdAt: -1 })
      .lean();
  }

  async reviewVirtualSubmission(
    submissionId: string,
    dto: ReviewLabSubmissionDto,
    actor: AuthenticatedUser,
  ) {
    const submission = await this.labSubmissionModel.findById(submissionId);

    if (!submission || submission.deletedAt) {
      throw new NotFoundException('Lab submission not found');
    }

    submission.status = dto.status ?? LabSubmissionStatus.Reviewed;
    submission.score = dto.score ?? submission.score;
    submission.teacherComment = dto.teacherComment ?? submission.teacherComment;
    submission.reviewedBy = new Types.ObjectId(actor.sub);
    submission.checkedAt = new Date();
    submission.updatedBy = new Types.ObjectId(actor.sub);
    await submission.save();

    await this.auditService.log({
      actorId: actor.sub,
      action: 'virtual_lab.reviewed',
      entity: LabSubmission.name,
      entityId: submission.id,
      metadata: { score: submission.score, status: submission.status },
    });

    return this.serializeSubmission(submission);
  }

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
