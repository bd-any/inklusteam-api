import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuditService } from '../audit/audit.service';
import { CoursesService } from '../courses/courses.service';
import { FilesService } from '../files/files.service';
import { GroupsService } from '../groups/groups.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { Enrollment, EnrollmentDocument } from '../courses/schemas/enrollment.schema';
import { Assignment, AssignmentDocument } from './schemas/assignment.schema';
import {
  Submission,
  SubmissionDocument,
  SubmissionStatus,
} from './schemas/submission.schema';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { ReviewSubmissionDto } from './dto/review-submission.dto';
import { SubmitAssignmentDto } from './dto/submit-assignment.dto';

@Injectable()
export class AssignmentsService {
  constructor(
    @InjectModel(Assignment.name)
    private readonly assignmentModel: Model<AssignmentDocument>,
    @InjectModel(Submission.name)
    private readonly submissionModel: Model<SubmissionDocument>,
    @InjectModel(Enrollment.name)
    private readonly enrollmentModel: Model<EnrollmentDocument>,
    private readonly coursesService: CoursesService,
    private readonly filesService: FilesService,
    private readonly groupsService: GroupsService,
    private readonly notificationsService: NotificationsService,
    private readonly auditService: AuditService,
  ) {}

  async create(dto: CreateAssignmentDto, actor: AuthenticatedUser) {
    await this.coursesService.assertTeacherCourseAccess(dto.courseId, actor);

    const assignment = await this.assignmentModel.create({
      ...dto,
      dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined,
      teacherId: new Types.ObjectId(actor.sub),
      maxScore: dto.maxScore ?? 100,
      rubric: dto.rubric ?? [],
      allowedSubmissionTypes: dto.allowedSubmissionTypes ?? ['text', 'file', 'link'],
      isPublished: dto.isPublished ?? true,
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    const enrollments = await this.enrollmentModel.find({
      courseId: dto.courseId,
      deletedAt: null,
    });

    if (enrollments.length > 0) {
      await this.notificationsService.createMany(
        {
          userIds: enrollments.map((item) => item.studentId.toString()),
          type: NotificationType.AssignmentDue,
          title: 'Yangi topshiriq',
          message: `${assignment.title} topshirig‘i qo‘shildi`,
          data: {
            assignmentId: assignment.id,
            dueAt: assignment.dueAt,
          },
        },
        actor.sub,
      );
    }

    return assignment;
  }

  async list(actor: AuthenticatedUser, courseId?: string) {
    const filter: Record<string, unknown> = {
      deletedAt: null,
    };

    if (courseId) {
      filter.courseId = courseId;
    }

    if (actor.roles.includes(Role.Teacher)) {
      filter.courseId = {
        $in: await this.coursesService.getAssignedTeacherCourseIds(actor.sub),
      };
    }

    if (actor.roles.includes(Role.Student)) {
      const assignedCourseIds = await this.groupsService.getStudentAssignedCourseIds(actor.sub);
      filter.courseId = {
        $in: assignedCourseIds.map((courseId) => new Types.ObjectId(courseId)),
      };
      filter.isPublished = true;
    }

    return this.assignmentModel.find(filter).sort({ dueAt: 1, createdAt: -1 }).lean();
  }

  async submit(assignmentId: string, dto: SubmitAssignmentDto, actor: AuthenticatedUser) {
    const assignment = await this.assignmentModel.findById(assignmentId);

    if (!assignment || assignment.deletedAt) {
      throw new NotFoundException('Assignment not found');
    }

    if (actor.roles.includes(Role.Student)) {
      const assigned = await this.groupsService.isCourseAssignedToStudent(
        assignment.courseId.toString(),
        actor.sub,
      );

      if (!assigned) {
        throw new ForbiddenException('You do not have access to this assignment course');
      }
    }

    if (dto.fileIds?.length) {
      await Promise.all(dto.fileIds.map((fileId) => this.filesService.findByIdOrThrow(fileId)));
    }

    const status = dto.status ?? SubmissionStatus.Submitted;
    const submission = await this.submissionModel.findOneAndUpdate(
      {
        assignmentId,
        studentId: actor.sub,
        deletedAt: null,
      },
      {
        assignmentId: new Types.ObjectId(assignmentId),
        studentId: new Types.ObjectId(actor.sub),
        textContent: dto.textContent,
        links: dto.links ?? [],
        fileIds: (dto.fileIds ?? []).map((fileId) => new Types.ObjectId(fileId)),
        status,
        submittedAt:
          status === SubmissionStatus.Submitted ? new Date() : undefined,
        updatedBy: new Types.ObjectId(actor.sub),
        createdBy: new Types.ObjectId(actor.sub),
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      },
    );

    return submission;
  }

  async listSubmissions(assignmentId: string, actor: AuthenticatedUser) {
    const assignment = await this.assignmentModel.findById(assignmentId);

    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }

    if (actor.roles.includes(Role.Teacher)) {
      await this.coursesService.assertTeacherCourseAccess(assignment.courseId.toString(), actor);
    }

    if (actor.roles.includes(Role.Student)) {
      return this.submissionModel
        .find({
          assignmentId,
          studentId: actor.sub,
          deletedAt: null,
        })
        .lean();
    }

    return this.submissionModel
      .find({ assignmentId, deletedAt: null })
      .sort({ createdAt: -1 })
      .lean();
  }

  async review(submissionId: string, dto: ReviewSubmissionDto, actor: AuthenticatedUser) {
    const submission = await this.submissionModel.findById(submissionId);

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    const assignment = await this.assignmentModel.findById(submission.assignmentId);

    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }

    if (actor.roles.includes(Role.Teacher)) {
      await this.coursesService.assertTeacherCourseAccess(assignment.courseId.toString(), actor);
    }

    submission.teacherFeedback = dto.teacherFeedback;
    submission.score = dto.score;
    submission.status = dto.status ?? SubmissionStatus.Reviewed;
    submission.reviewedBy = new Types.ObjectId(actor.sub);
    submission.reviewedAt = new Date();
    submission.updatedBy = new Types.ObjectId(actor.sub);
    await submission.save();

    await this.notificationsService.createMany(
      {
        userIds: [submission.studentId.toString()],
        type: NotificationType.FeedbackPosted,
        title: 'Topshiriq bo‘yicha fikr bildirildi',
        message: `${assignment.title} uchun fikr va baho yuborildi`,
        data: {
          submissionId: submission.id,
          assignmentId: assignment.id,
          status: submission.status,
        },
      },
      actor.sub,
    );

    return submission;
  }
}




