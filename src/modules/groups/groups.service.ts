import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuditService } from '../audit/audit.service';
import { Course, CourseDocument } from '../courses/schemas/course.schema';
import {
  Enrollment,
  EnrollmentDocument,
  EnrollmentStatus,
} from '../courses/schemas/enrollment.schema';
import {
  LessonProgress,
  LessonProgressDocument,
} from '../courses/schemas/lesson-progress.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { CreateGroupDto } from './dto/create-group.dto';
import { UpdateGroupCoursesDto } from './dto/update-group-courses.dto';
import { UpdateGroupStudentsDto } from './dto/update-group-students.dto';
import { UpdateGroupDto } from './dto/update-group.dto';
import { Group, GroupDocument } from './schemas/group.schema';

@Injectable()
export class GroupsService {
  constructor(
    @InjectModel(Group.name)
    private readonly groupModel: Model<GroupDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectModel(Course.name)
    private readonly courseModel: Model<CourseDocument>,
    @InjectModel(Enrollment.name)
    private readonly enrollmentModel: Model<EnrollmentDocument>,
    @InjectModel(LessonProgress.name)
    private readonly lessonProgressModel: Model<LessonProgressDocument>,
    private readonly auditService: AuditService,
  ) {}

  private toObjectIds(ids?: string[]): Types.ObjectId[] {
    return Array.from(new Set(ids ?? [])).map((id) => new Types.ObjectId(id));
  }

  private toStringIds(ids?: Types.ObjectId[]): string[] {
    return Array.from(new Set((ids ?? []).map((id) => id.toString())));
  }

  private async ensureTeacherExists(teacherId: string): Promise<void> {
    const teacher = await this.userModel.findOne({
      _id: teacherId,
      roles: Role.Teacher,
      deletedAt: null,
      isActive: true,
    });

    if (!teacher) {
      throw new BadRequestException('Teacher not found or inactive');
    }
  }

  private async ensureStudentsExist(studentIds: string[]): Promise<void> {
    if (studentIds.length === 0) {
      return;
    }

    const students = await this.userModel.find({
      _id: { $in: studentIds },
      roles: Role.Student,
      deletedAt: null,
      isActive: true,
    });

    if (students.length !== studentIds.length) {
      throw new BadRequestException('One or more selected students are invalid');
    }
  }

  private async ensureCoursesBelongToTeacher(courseIds: string[], teacherId: string): Promise<void> {
    if (courseIds.length === 0) {
      return;
    }

    const courses = await this.courseModel.find({
      _id: { $in: courseIds },
      teacherId,
      deletedAt: null,
    });

    if (courses.length !== courseIds.length) {
      throw new BadRequestException('One or more selected courses are invalid for this teacher');
    }
  }

  private async getGroupOrThrow(groupId: string): Promise<GroupDocument> {
    const group = await this.groupModel.findById(groupId);

    if (!group || group.deletedAt) {
      throw new NotFoundException('Group not found');
    }

    return group;
  }

  private async assertManageAccess(groupId: string, actor: AuthenticatedUser): Promise<GroupDocument> {
    const group = await this.getGroupOrThrow(groupId);

    if (actor.roles.includes(Role.Admin)) {
      return group;
    }

    if (actor.roles.includes(Role.Teacher) && group.teacherId.toString() === actor.sub) {
      return group;
    }

    throw new ForbiddenException('Group access denied');
  }

  async getGroupForActor(groupId: string, actor: AuthenticatedUser): Promise<GroupDocument> {
    const group = await this.getGroupOrThrow(groupId);

    if (actor.roles.includes(Role.Admin)) {
      return group;
    }

    if (actor.roles.includes(Role.Teacher) && group.teacherId.toString() === actor.sub) {
      return group;
    }

    if (actor.roles.includes(Role.Student)) {
      const isMember = group.studentIds.some((studentId) => studentId.toString() === actor.sub);
      if (isMember) {
        return group;
      }
    }

    throw new ForbiddenException('Group access denied');
  }

  private async syncEnrollmentAccess(
    studentId: string,
    courseId: string,
    actorId: string,
  ): Promise<void> {
    const hasAccess = await this.groupModel.exists({
      deletedAt: null,
      isActive: true,
      studentIds: new Types.ObjectId(studentId),
      courseIds: new Types.ObjectId(courseId),
    });

    if (hasAccess) {
      await this.enrollmentModel.findOneAndUpdate(
        {
          studentId: new Types.ObjectId(studentId),
          courseId: new Types.ObjectId(courseId),
          deletedAt: null,
        },
        {
          status: EnrollmentStatus.Active,
          updatedBy: new Types.ObjectId(actorId),
          createdBy: new Types.ObjectId(actorId),
          enrolledAt: new Date(),
          lastActivityAt: new Date(),
        },
        {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
        },
      );
      return;
    }

    await this.enrollmentModel.findOneAndUpdate(
      {
        studentId: new Types.ObjectId(studentId),
        courseId: new Types.ObjectId(courseId),
        deletedAt: null,
      },
      {
        status: EnrollmentStatus.Dropped,
        updatedBy: new Types.ObjectId(actorId),
      },
    );
  }

  private async reconcileGroupAccess(
    group: GroupDocument,
    previousStudentIds: string[],
    previousCourseIds: string[],
    actorId: string,
  ): Promise<void> {
    const affectedStudents = Array.from(
      new Set([...previousStudentIds, ...this.toStringIds(group.studentIds)]),
    );
    const affectedCourses = Array.from(
      new Set([...previousCourseIds, ...this.toStringIds(group.courseIds)]),
    );

    for (const studentId of affectedStudents) {
      for (const courseId of affectedCourses) {
        await this.syncEnrollmentAccess(studentId, courseId, actorId);
      }
    }
  }

  async create(dto: CreateGroupDto, actor: AuthenticatedUser) {
    const teacherId = actor.roles.includes(Role.Admin)
      ? dto.teacherId ?? actor.sub
      : actor.sub;

    if (!actor.roles.includes(Role.Admin) && !actor.roles.includes(Role.Teacher)) {
      throw new ForbiddenException('Only admin or teacher can create groups');
    }

    if (actor.roles.includes(Role.Teacher) && dto.teacherId && dto.teacherId !== actor.sub) {
      throw new ForbiddenException('Teacher can only create own groups');
    }

    await this.ensureTeacherExists(teacherId);
    const studentIds = Array.from(new Set(dto.studentIds ?? []));
    const courseIds = Array.from(new Set(dto.courseIds ?? []));
    await this.ensureStudentsExist(studentIds);
    await this.ensureCoursesBelongToTeacher(courseIds, teacherId);

    const group = await this.groupModel.create({
      name: dto.name,
      description: dto.description,
      teacherId: new Types.ObjectId(teacherId),
      studentIds: this.toObjectIds(studentIds),
      courseIds: this.toObjectIds(courseIds),
      isActive: dto.isActive ?? true,
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    await this.reconcileGroupAccess(group, [], [], actor.sub);

    await this.auditService.log({
      actorId: actor.sub,
      action: 'group.created',
      entity: Group.name,
      entityId: group.id,
    });

    return group;
  }

  async list(actor: AuthenticatedUser): Promise<Array<Record<string, unknown>>> {
    const filter: Record<string, unknown> = { deletedAt: null };

    if (actor.roles.includes(Role.Teacher)) {
      filter.teacherId = actor.sub;
    }

    if (actor.roles.includes(Role.Student)) {
      filter.studentIds = new Types.ObjectId(actor.sub);
      filter.isActive = true;
    }

    const groups = await this.groupModel.find(filter).sort({ createdAt: -1 }).lean();

    return groups.map((group) => ({
      ...group,
      studentCount: group.studentIds.length,
      courseCount: group.courseIds.length,
    }));
  }

  async getOne(groupId: string, actor: AuthenticatedUser) {
    const group = await this.getGroupForActor(groupId, actor);
    return group.toObject();
  }

  async update(groupId: string, dto: UpdateGroupDto, actor: AuthenticatedUser) {
    const group = await this.assertManageAccess(groupId, actor);
    const previousStudentIds = this.toStringIds(group.studentIds);
    const previousCourseIds = this.toStringIds(group.courseIds);

    if (dto.teacherId) {
      if (!actor.roles.includes(Role.Admin)) {
        throw new ForbiddenException('Only admin can reassign group teacher');
      }

      await this.ensureTeacherExists(dto.teacherId);
      group.teacherId = new Types.ObjectId(dto.teacherId);
    }

    if (dto.studentIds) {
      await this.ensureStudentsExist(dto.studentIds);
      group.studentIds = this.toObjectIds(dto.studentIds);
    }

    if (dto.courseIds) {
      await this.ensureCoursesBelongToTeacher(
        dto.courseIds,
        (dto.teacherId ?? group.teacherId.toString()),
      );
      group.courseIds = this.toObjectIds(dto.courseIds);
    }

    if (dto.name !== undefined) {
      group.name = dto.name;
    }

    if (dto.description !== undefined) {
      group.description = dto.description;
    }

    if (dto.isActive !== undefined) {
      group.isActive = dto.isActive;
    }

    group.updatedBy = new Types.ObjectId(actor.sub);
    await group.save();
    await this.reconcileGroupAccess(group, previousStudentIds, previousCourseIds, actor.sub);

    return group;
  }

  async remove(groupId: string, actor: AuthenticatedUser) {
    const group = await this.assertManageAccess(groupId, actor);
    const previousStudentIds = this.toStringIds(group.studentIds);
    const previousCourseIds = this.toStringIds(group.courseIds);

    group.isActive = false;
    group.deletedAt = new Date();
    group.updatedBy = new Types.ObjectId(actor.sub);
    await group.save();
    await this.reconcileGroupAccess(group, previousStudentIds, previousCourseIds, actor.sub);

    await this.auditService.log({
      actorId: actor.sub,
      action: 'group.deleted',
      entity: Group.name,
      entityId: group.id,
    });

    return { success: true };
  }

  async setActive(groupId: string, isActive: boolean, actor: AuthenticatedUser) {
    const group = await this.assertManageAccess(groupId, actor);
    const previousStudentIds = this.toStringIds(group.studentIds);
    const previousCourseIds = this.toStringIds(group.courseIds);

    group.isActive = isActive;
    group.updatedBy = new Types.ObjectId(actor.sub);
    await group.save();
    await this.reconcileGroupAccess(group, previousStudentIds, previousCourseIds, actor.sub);

    return group;
  }

  async addStudents(groupId: string, dto: UpdateGroupStudentsDto, actor: AuthenticatedUser) {
    const group = await this.assertManageAccess(groupId, actor);
    const previousStudentIds = this.toStringIds(group.studentIds);
    const nextStudentIds = Array.from(new Set([...previousStudentIds, ...dto.studentIds]));

    await this.ensureStudentsExist(nextStudentIds);
    group.studentIds = this.toObjectIds(nextStudentIds);
    group.updatedBy = new Types.ObjectId(actor.sub);
    await group.save();
    await this.reconcileGroupAccess(group, previousStudentIds, this.toStringIds(group.courseIds), actor.sub);

    return group;
  }

  async removeStudent(groupId: string, studentId: string, actor: AuthenticatedUser) {
    const group = await this.assertManageAccess(groupId, actor);
    const previousStudentIds = this.toStringIds(group.studentIds);

    group.studentIds = group.studentIds.filter((item) => item.toString() !== studentId);
    group.updatedBy = new Types.ObjectId(actor.sub);
    await group.save();
    await this.reconcileGroupAccess(group, previousStudentIds, this.toStringIds(group.courseIds), actor.sub);

    return { success: true };
  }

  async assignCourses(groupId: string, dto: UpdateGroupCoursesDto, actor: AuthenticatedUser) {
    const group = await this.assertManageAccess(groupId, actor);
    const previousCourseIds = this.toStringIds(group.courseIds);
    const nextCourseIds = Array.from(new Set([...previousCourseIds, ...dto.courseIds]));

    await this.ensureCoursesBelongToTeacher(nextCourseIds, group.teacherId.toString());
    group.courseIds = this.toObjectIds(nextCourseIds);
    group.updatedBy = new Types.ObjectId(actor.sub);
    await group.save();
    await this.reconcileGroupAccess(group, this.toStringIds(group.studentIds), previousCourseIds, actor.sub);

    return group;
  }

  async removeCourse(groupId: string, courseId: string, actor: AuthenticatedUser) {
    const group = await this.assertManageAccess(groupId, actor);
    const previousCourseIds = this.toStringIds(group.courseIds);

    group.courseIds = group.courseIds.filter((item) => item.toString() !== courseId);
    group.updatedBy = new Types.ObjectId(actor.sub);
    await group.save();
    await this.reconcileGroupAccess(group, this.toStringIds(group.studentIds), previousCourseIds, actor.sub);

    return { success: true };
  }

  async getStudentAssignedCourseIds(studentId: string): Promise<string[]> {
    const groups = await this.groupModel.find({
      studentIds: new Types.ObjectId(studentId),
      isActive: true,
      deletedAt: null,
    });

    return Array.from(
      new Set(groups.flatMap((group) => group.courseIds.map((courseId) => courseId.toString()))),
    );
  }

  async isCourseAssignedToStudent(courseId: string, studentId: string): Promise<boolean> {
    const group = await this.groupModel.findOne({
      courseIds: new Types.ObjectId(courseId),
      studentIds: new Types.ObjectId(studentId),
      isActive: true,
      deletedAt: null,
    });

    return !!group;
  }

  async getTeacherStudentIds(teacherId: string): Promise<string[]> {
    const groups = await this.groupModel.find({
      teacherId: new Types.ObjectId(teacherId),
      isActive: true,
      deletedAt: null,
    });

    return Array.from(
      new Set(groups.flatMap((group) => group.studentIds.map((studentId) => studentId.toString()))),
    );
  }

  async getLinkedTeacherIdsForStudent(studentId: string): Promise<string[]> {
    const groups = await this.groupModel.find({
      studentIds: new Types.ObjectId(studentId),
      isActive: true,
      deletedAt: null,
    });

    return Array.from(new Set(groups.map((group) => group.teacherId.toString())));
  }

  async teacherAndStudentAreLinked(teacherId: string, studentId: string): Promise<boolean> {
    const group = await this.groupModel.findOne({
      teacherId: new Types.ObjectId(teacherId),
      studentIds: new Types.ObjectId(studentId),
      isActive: true,
      deletedAt: null,
    });

    return !!group;
  }

  async getStatistics(groupId: string, actor: AuthenticatedUser) {
    const group = await this.getGroupForActor(groupId, actor);
    const studentIds = group.studentIds.map((studentId) => studentId.toString());
    const courseIds = group.courseIds.map((courseId) => courseId.toString());

    const [enrollments, recentActivity] = await Promise.all([
      this.enrollmentModel
        .find({
          studentId: { $in: studentIds.map((studentId) => new Types.ObjectId(studentId)) },
          courseId: { $in: courseIds.map((courseId) => new Types.ObjectId(courseId)) },
          deletedAt: null,
        })
        .lean(),
      this.lessonProgressModel
        .find({
          studentId: { $in: studentIds.map((studentId) => new Types.ObjectId(studentId)) },
          courseId: { $in: courseIds.map((courseId) => new Types.ObjectId(courseId)) },
          deletedAt: null,
        })
        .sort({ updatedAt: -1 })
        .limit(10)
        .lean(),
    ]);

    const averageProgress = enrollments.length
      ? Math.round(
          enrollments.reduce((sum, item) => sum + item.progressPercent, 0) / enrollments.length,
        )
      : 0;

    return {
      groupId: group.id,
      groupName: group.name,
      isActive: group.isActive,
      studentsCount: group.studentIds.length,
      assignedCoursesCount: group.courseIds.length,
      averageProgress,
      completedLessonsCount: enrollments.reduce((sum, item) => sum + item.completedLessonsCount, 0),
      completedMicroLessonsCount: enrollments.reduce(
        (sum, item) => sum + item.completedMicroLessonsCount,
        0,
      ),
      recentActivity,
    };
  }
}

