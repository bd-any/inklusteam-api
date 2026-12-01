import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { Role } from '../../common/enums/role.enum';
import { buildPaginationMeta } from '../../common/utils/pagination.util';
import { AuditService } from '../audit/audit.service';
import { GroupsService } from '../groups/groups.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { CreateCourseModuleDto } from './dto/create-course-module.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { CreateMicroLessonDto } from './dto/create-micro-lesson.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { UpdateCourseModuleDto } from './dto/update-course-module.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { UpdateProgressDto } from './dto/update-progress.dto';
import { Course, CourseDocument } from './schemas/course.schema';
import { CourseModuleEntity, CourseModuleEntityDocument } from './schemas/course-module.schema';
import { Enrollment, EnrollmentDocument, EnrollmentStatus } from './schemas/enrollment.schema';
import {
  LessonProgress,
  LessonProgressDocument,
  LessonProgressStatus,
} from './schemas/lesson-progress.schema';
import { Lesson, LessonDocument } from './schemas/lesson.schema';
import { MicroLesson, MicroLessonDocument } from './schemas/micro-lesson.schema';
import { PublishStatus } from '../../common/enums/publish-status.enum';
import { aiBuildPending, AiCourseBuildWrite, createAiBuildRecord } from './ai-course-build';

@Injectable()
export class CoursesService {
  constructor(
    @InjectModel(Course.name)
    private readonly courseModel: Model<CourseDocument>,
    @InjectModel(CourseModuleEntity.name)
    private readonly moduleModel: Model<CourseModuleEntityDocument>,
    @InjectModel(Lesson.name)
    private readonly lessonModel: Model<LessonDocument>,
    @InjectModel(MicroLesson.name)
    private readonly microLessonModel: Model<MicroLessonDocument>,
    @InjectModel(Enrollment.name)
    private readonly enrollmentModel: Model<EnrollmentDocument>,
    @InjectModel(LessonProgress.name)
    private readonly lessonProgressModel: Model<LessonProgressDocument>,
    private readonly groupsService: GroupsService,
    private readonly auditService: AuditService,
  ) {}

  async assertTeacherCourseAccess(
    courseId: string,
    actor: AuthenticatedUser,
  ): Promise<CourseDocument> {
    const course = await this.courseModel.findById(courseId);

    if (!course || course.deletedAt) {
      throw new NotFoundException('Course not found');
    }

    if (actor.roles.includes(Role.Admin)) {
      return course;
    }

    const isAssignedTeacher = course.assignedTeacherIds.some(
      (teacherId) => teacherId.toString() === actor.sub,
    );

    if (
      !actor.roles.includes(Role.Teacher) ||
      (course.teacherId.toString() !== actor.sub && !isAssignedTeacher)
    ) {
      throw new ForbiddenException('Course access denied');
    }

    return course;
  }

  async assertStudentCourseAccess(courseId: string, studentId: string): Promise<void> {
    const assigned = await this.groupsService.isCourseAssignedToStudent(courseId, studentId);
    const enrolled = await this.enrollmentModel.exists({
      courseId: new Types.ObjectId(courseId),
      studentId: new Types.ObjectId(studentId),
      status: { $in: [EnrollmentStatus.Active, EnrollmentStatus.Completed] },
      deletedAt: null,
    });

    if (!assigned && !enrolled) {
      throw new ForbiddenException('Course access denied');
    }
  }

  async getStudentAccessibleCourseIds(studentId: string): Promise<string[]> {
    const [assignedCourseIds, enrollments] = await Promise.all([
      this.groupsService.getStudentAssignedCourseIds(studentId),
      this.enrollmentModel
        .find({
          studentId: new Types.ObjectId(studentId),
          status: { $in: [EnrollmentStatus.Active, EnrollmentStatus.Completed] },
          deletedAt: null,
        })
        .select({ courseId: 1 })
        .lean(),
    ]);

    return Array.from(
      new Set([
        ...assignedCourseIds.map((id) => id.toString()),
        ...enrollments.map((item) => item.courseId.toString()),
      ]),
    );
  }

  async getAssignedTeacherCourseIds(teacherId: string): Promise<Types.ObjectId[]> {
    const courses = await this.courseModel
      .find({
        deletedAt: null,
        $or: [
          { teacherId: new Types.ObjectId(teacherId) },
          { assignedTeacherIds: new Types.ObjectId(teacherId) },
        ],
      })
      .select({ _id: 1 })
      .lean();

    return courses.map((course) => new Types.ObjectId(course._id));
  }

  private buildAssignedTeacherIds(primaryTeacherId: string, assignedTeacherIds?: string[]) {
    return Array.from(new Set([primaryTeacherId, ...(assignedTeacherIds ?? [])])).map(
      (teacherId) => new Types.ObjectId(teacherId),
    );
  }

  private async enrichAssignedTeachers(
    courses: Array<Record<string, any>>,
  ): Promise<Array<Record<string, unknown>>> {
    const assignedTeacherIds = courses.map((course) =>
      this.buildAssignedTeacherIds(
        course.teacherId.toString(),
        (course.assignedTeacherIds ?? []).map((teacherId: Types.ObjectId) => teacherId.toString()),
      ),
    );
    const populatedCourses = await this.courseModel.populate(
      courses.map((course, index) => ({
        ...course,
        assignedTeacherIds: assignedTeacherIds[index],
      })),
      {
        path: 'assignedTeacherIds',
        match: {
          roles: { $in: [Role.Teacher], $nin: [Role.Admin] },
          deletedAt: null,
        },
        select: { firstName: 1, lastName: 1, email: 1 },
      },
    );

    return populatedCourses.map((course, index) => ({
      ...course,
      assignedTeacherIds: assignedTeacherIds[index],
      assignedTeachers: (course.assignedTeacherIds ?? []).map(
        (teacher: {
          _id: Types.ObjectId;
          firstName?: string;
          lastName?: string;
          email?: string;
        }) => ({
          _id: teacher._id,
          firstName: teacher.firstName,
          lastName: teacher.lastName,
          email: teacher.email,
        }),
      ),
    }));
  }

  async createCourse(dto: CreateCourseDto, actor: AuthenticatedUser, build?: AiCourseBuildWrite & { fingerprint: string }) {
    const existing = await this.courseModel.findOne({ slug: dto.slug.toLowerCase() });

    if (existing && !existing.deletedAt) {
      throw new ConflictException('Course slug already exists');
    }

    const teacherId = actor.roles.includes(Role.Admin)
      ? (dto.teacherId ?? dto.assignedTeacherIds?.[0] ?? actor.sub)
      : actor.sub;
    const assignedTeacherIds = actor.roles.includes(Role.Admin)
      ? this.buildAssignedTeacherIds(teacherId, dto.assignedTeacherIds)
      : this.buildAssignedTeacherIds(teacherId);

    const { doc: course, created } = await createAiBuildRecord<CourseDocument>(this.courseModel, {
      title: dto.title,
      slug: dto.slug.toLowerCase(),
      description: dto.description,
      tags: dto.tags ?? [],
      difficultyLevel: dto.difficultyLevel,
      estimatedDurationMinutes: dto.estimatedDurationMinutes ?? 0,
      mediaType: dto.mediaType,
      locale: dto.locale ?? dto.language ?? 'uz',
      coverImageUrl: dto.coverImageUrl,
      teacherId: new Types.ObjectId(teacherId),
      assignedTeacherIds,
      aiGenerated: dto.aiGenerated ?? false,
      ...(build ? { aiBuildFingerprint: build.fingerprint } : {}),
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    }, build);

    if (created) await this.auditService.log({
      actorId: actor.sub,
      action: 'course.created',
      entity: Course.name,
      entityId: course.id,
    });

    return course;
  }

  async getAiBuildCourse(courseId: string, actor: AuthenticatedUser, fingerprint?: string) {
    const course = await this.courseModel.findById(courseId).select('+aiBuildFingerprint');
    if (!course || !course.aiBuildFingerprint || course.createdBy?.toString() !== actor.sub ||
        (course.deletedAt && course.deletedAt.getTime() !== aiBuildPending.getTime())) {
      throw new NotFoundException('AI kursi topilmadi.');
    }
    if (fingerprint && course.aiBuildFingerprint !== fingerprint) {
      throw new ConflictException('Ushbu saqlash so‘rovi boshqa kurs qoralamasiga tegishli.');
    }
    return course;
  }

  async finishAiBuild(courseId: string, actor: AuthenticatedUser) {
    await this.getAiBuildCourse(courseId, actor);
    await this.moduleModel.updateMany({ courseId, deletedAt: aiBuildPending }, { $set: { deletedAt: null } });
    await this.lessonModel.updateMany({ courseId, deletedAt: aiBuildPending }, { $set: { deletedAt: null } });
    const result = await this.courseModel.updateOne({ _id: courseId, deletedAt: aiBuildPending }, { $set: { deletedAt: null } });
    return Boolean(result.modifiedCount);
  }

  async updateCourse(courseId: string, dto: UpdateCourseDto, actor: AuthenticatedUser) {
    const course = await this.assertTeacherCourseAccess(courseId, actor);

    if (dto.slug && dto.slug.toLowerCase() !== course.slug) {
      const existing = await this.courseModel.findOne({
        slug: dto.slug.toLowerCase(),
        _id: { $ne: course._id },
        deletedAt: null,
      });
      if (existing) {
        throw new ConflictException('Course slug already exists');
      }
    }

    if ((dto.teacherId || dto.assignedTeacherIds) && !actor.roles.includes(Role.Admin)) {
      throw new ForbiddenException('Only admin can reassign course teachers');
    }

    if (actor.roles.includes(Role.Admin) && (dto.teacherId || dto.assignedTeacherIds)) {
      const teacherId = dto.teacherId ?? course.teacherId.toString();
      course.teacherId = new Types.ObjectId(teacherId);
      course.assignedTeacherIds = this.buildAssignedTeacherIds(
        teacherId,
        dto.assignedTeacherIds ?? course.assignedTeacherIds.map((id) => id.toString()),
      );
    }

    Object.assign(course, {
      title: dto.title ?? course.title,
      slug: dto.slug ? dto.slug.toLowerCase() : course.slug,
      description: dto.description ?? course.description,
      tags: dto.tags ?? course.tags,
      difficultyLevel: dto.difficultyLevel ?? course.difficultyLevel,
      estimatedDurationMinutes: dto.estimatedDurationMinutes ?? course.estimatedDurationMinutes,
      mediaType: dto.mediaType ?? course.mediaType,
      locale: dto.locale ?? dto.language ?? course.locale ?? 'uz',
      coverImageUrl: dto.coverImageUrl ?? course.coverImageUrl,
      aiGenerated: dto.aiGenerated ?? course.aiGenerated,
      updatedBy: new Types.ObjectId(actor.sub),
    });
    await course.save();

    return course;
  }

  async publishCourse(courseId: string, actor: AuthenticatedUser) {
    const course = await this.assertTeacherCourseAccess(courseId, actor);
    course.publishStatus = PublishStatus.Published;
    course.publishedAt = new Date();
    course.updatedBy = new Types.ObjectId(actor.sub);
    await course.save();
    return course;
  }

  async archiveCourse(courseId: string, actor: AuthenticatedUser) {
    const course = await this.assertTeacherCourseAccess(courseId, actor);
    course.deletedAt = new Date();
    course.updatedBy = new Types.ObjectId(actor.sub);
    await course.save();

    await Promise.all([
      this.moduleModel.updateMany(
        { courseId: course._id, deletedAt: null },
        { deletedAt: new Date(), updatedBy: new Types.ObjectId(actor.sub) },
      ),
      this.lessonModel.updateMany(
        { courseId: course._id, deletedAt: null },
        { deletedAt: new Date(), updatedBy: new Types.ObjectId(actor.sub) },
      ),
      this.microLessonModel.updateMany(
        { courseId: course._id, deletedAt: null },
        { deletedAt: new Date(), updatedBy: new Types.ObjectId(actor.sub) },
      ),
    ]);

    return { success: true };
  }

  async listCourses(
    query: PaginationQueryDto,
    actor?: AuthenticatedUser,
  ): Promise<{
    items: Array<Record<string, unknown>>;
    meta: ReturnType<typeof buildPaginationMeta>;
  }> {
    const filter: Record<string, unknown> = {
      deletedAt: null,
    };

    if (!actor) {
      filter.publishStatus = PublishStatus.Published;
    }

    if (actor?.roles.includes(Role.Teacher)) {
      filter.$or = [
        { teacherId: new Types.ObjectId(actor.sub) },
        { assignedTeacherIds: new Types.ObjectId(actor.sub) },
      ];
    }

    if (actor?.roles.includes(Role.Student)) {
      const accessibleCourseIds = await this.getStudentAccessibleCourseIds(actor.sub);
      filter._id = { $in: accessibleCourseIds.map((id) => new Types.ObjectId(id)) };
    }

    if (query.search) {
      filter.$text = { $search: query.search };
    }

    const [items, total] = await Promise.all([
      this.courseModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean(),
      this.courseModel.countDocuments(filter),
    ]);

    const responseItems = actor?.roles.includes(Role.Admin)
      ? await this.enrichAssignedTeachers(items as Array<Record<string, any>>)
      : (items as unknown as Array<Record<string, unknown>>);

    return {
      items: responseItems,
      meta: buildPaginationMeta(total, query),
    };
  }

  async listPublicCourses(query: PaginationQueryDto): Promise<{
    items: Array<Record<string, unknown>>;
    meta: ReturnType<typeof buildPaginationMeta>;
  }> {
    return this.listCourses(query);
  }

  async enrollCourse(courseId: string, studentId: string) {
    const course = await this.courseModel.findOne({
      _id: courseId,
      publishStatus: PublishStatus.Published,
      deletedAt: null,
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const enrollment = await this.enrollmentModel.findOneAndUpdate(
      {
        courseId: course._id,
        studentId: new Types.ObjectId(studentId),
        deletedAt: null,
      },
      {
        $setOnInsert: {
          courseId: course._id,
          studentId: new Types.ObjectId(studentId),
          progressPercent: 0,
          completedLessonsCount: 0,
          completedMicroLessonsCount: 0,
          enrolledAt: new Date(),
          createdBy: new Types.ObjectId(studentId),
        },
        $set: {
          status: EnrollmentStatus.Active,
          lastActivityAt: new Date(),
          updatedBy: new Types.ObjectId(studentId),
        },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      },
    );

    await this.auditService.log({
      actorId: studentId,
      action: 'course.enrolled',
      entity: Enrollment.name,
      entityId: enrollment.id,
      metadata: {
        courseId,
      },
    });

    return enrollment;
  }

  async getMyEnrolledCourses(studentId: string): Promise<Array<Record<string, unknown>>> {
    const enrollments = await this.enrollmentModel
      .find({
        studentId: new Types.ObjectId(studentId),
        status: { $in: [EnrollmentStatus.Active, EnrollmentStatus.Completed] },
        deletedAt: null,
      })
      .sort({ lastActivityAt: -1 })
      .lean();

    if (!enrollments.length) {
      return [];
    }

    const courseIds = enrollments.map((item) => item.courseId);
    const courses = await this.courseModel
      .find({
        _id: { $in: courseIds },
        deletedAt: null,
      })
      .lean();

    const enrollmentMap = new Map(enrollments.map((item) => [item.courseId.toString(), item]));

    return courses.map((course) => ({
      ...course,
      enrollment: enrollmentMap.get(course._id.toString()),
    }));
  }

  private async getCourseHierarchy(course: Course | Record<string, any>) {
    const courseId = (course as { _id: Types.ObjectId })._id;
    const [moduleDocs, lessons, microLessons, enrollments] = await Promise.all([
      this.moduleModel.find({ courseId, deletedAt: null }).sort({ order: 1 }).lean(),
      this.lessonModel.find({ courseId, deletedAt: null }).sort({ order: 1 }).lean(),
      this.microLessonModel.find({ courseId, deletedAt: null }).sort({ order: 1 }).lean(),
      this.enrollmentModel.countDocuments({
        courseId,
        status: { $in: [EnrollmentStatus.Active, EnrollmentStatus.Completed] },
        deletedAt: null,
      }),
    ]);

    const modules = moduleDocs.map((moduleItem) => ({
      ...moduleItem,
      lessons: lessons
        .filter((lesson) => lesson.moduleId.toString() === moduleItem._id.toString())
        .map((lesson) => ({
          ...lesson,
          microLessons: microLessons.filter(
            (microLesson) => microLesson.lessonId.toString() === lesson._id.toString(),
          ),
        })),
    }));

    return {
      ...course,
      enrolledCount: enrollments,
      topics: modules,
      modules,
    };
  }

  async getPublicCourseBySlugOrId(slugOrId: string): Promise<Record<string, unknown>> {
    const filter = Types.ObjectId.isValid(slugOrId)
      ? { _id: new Types.ObjectId(slugOrId) }
      : { slug: slugOrId.toLowerCase() };

    const course = await this.courseModel
      .findOne({
        ...filter,
        publishStatus: PublishStatus.Published,
        deletedAt: null,
      })
      .lean();

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    return this.getCourseHierarchy(course);
  }

  async getCourseById(
    courseId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const course = await this.courseModel.findById(courseId).lean();

    if (!course || course.deletedAt) {
      throw new NotFoundException('Course not found');
    }

    if (actor.roles.includes(Role.Teacher)) {
      const isAssignedTeacher = course.assignedTeacherIds.some(
        (teacherId) => teacherId.toString() === actor.sub,
      );
      if (course.teacherId.toString() !== actor.sub && !isAssignedTeacher) {
        throw new ForbiddenException('Course access denied');
      }
    }

    if (actor.roles.includes(Role.Student)) {
      await this.assertStudentCourseAccess(courseId, actor.sub);
    }

    const hierarchy = await this.getCourseHierarchy(course);

    if (!actor.roles.includes(Role.Admin)) {
      return hierarchy;
    }

    const [enrichedCourse] = await this.enrichAssignedTeachers([hierarchy]);
    return enrichedCourse;
  }

  private buildProgressUpdate(
    actorId: string,
    status: LessonProgressStatus,
    progressPercent: number,
    timeSpentSeconds: number,
  ) {
    return {
      $set: {
        status,
        progressPercent,
        timeSpentSeconds,
        lastAccessedAt: new Date(),
        updatedBy: new Types.ObjectId(actorId),
        createdBy: new Types.ObjectId(actorId),
        ...(status === LessonProgressStatus.Completed ? { completedAt: new Date() } : {}),
      },
      ...(status === LessonProgressStatus.Completed ? {} : { $unset: { completedAt: 1 } }),
    };
  }

  private buildLessonProgressSnapshot(params: {
    lessonProgress?: {
      status?: LessonProgressStatus;
      progressPercent?: number;
    } | null;
    microLessons: Array<{ _id: Types.ObjectId | string }>;
    microProgressMap: Map<
      string,
      {
        status?: LessonProgressStatus;
        progressPercent?: number;
      }
    >;
  }) {
    const { lessonProgress, microLessons, microProgressMap } = params;

    if (!microLessons.length) {
      const status =
        lessonProgress?.status === LessonProgressStatus.Completed
          ? 'completed'
          : lessonProgress?.status === LessonProgressStatus.InProgress
            ? 'in-progress'
            : 'upcoming';

      return {
        status,
        progressPercent: lessonProgress?.progressPercent ?? 0,
        completedTopicsCount: lessonProgress?.status === LessonProgressStatus.Completed ? 1 : 0,
        topicsCount: 1,
      };
    }

    let completedTopicsCount = 0;
    let touchedTopicsCount = 0;
    let aggregateProgress = 0;

    for (const microLesson of microLessons) {
      const progress = microProgressMap.get(microLesson._id.toString());

      if (progress?.status === LessonProgressStatus.Completed) {
        completedTopicsCount += 1;
        touchedTopicsCount += 1;
        aggregateProgress += 100;
        continue;
      }

      if (
        progress?.status === LessonProgressStatus.InProgress ||
        (progress?.progressPercent ?? 0) > 0
      ) {
        touchedTopicsCount += 1;
      }

      aggregateProgress += progress?.progressPercent ?? 0;
    }

    const progressPercent =
      lessonProgress?.progressPercent ??
      Math.min(100, Math.round(aggregateProgress / microLessons.length));
    const status =
      completedTopicsCount === microLessons.length
        ? 'completed'
        : touchedTopicsCount > 0 || lessonProgress?.status === LessonProgressStatus.InProgress
          ? 'in-progress'
          : 'upcoming';

    return {
      status,
      progressPercent,
      completedTopicsCount,
      topicsCount: microLessons.length,
    };
  }

  private async syncLessonProgressFromMicroLessons(params: {
    courseId: string;
    moduleId: string;
    lessonId: string;
    studentId: string;
  }) {
    const { courseId, moduleId, lessonId, studentId } = params;
    const lessonObjectId = new Types.ObjectId(lessonId);
    const studentObjectId = new Types.ObjectId(studentId);
    const [microLessons, progressDocs] = await Promise.all([
      this.microLessonModel.find({ lessonId: lessonObjectId, deletedAt: null }).lean(),
      this.lessonProgressModel
        .find({
          lessonId: lessonObjectId,
          studentId: studentObjectId,
          deletedAt: null,
          microLessonId: { $ne: null },
        })
        .lean(),
    ]);

    if (!microLessons.length) {
      return;
    }

    const progressMap = new Map(
      progressDocs
        .filter((item) => item.microLessonId)
        .map((item) => [item.microLessonId!.toString(), item]),
    );
    const snapshot = this.buildLessonProgressSnapshot({
      microLessons: microLessons.map((item) => ({ _id: item._id })),
      microProgressMap: progressMap,
    });
    const status =
      snapshot.status === 'completed'
        ? LessonProgressStatus.Completed
        : snapshot.status === 'in-progress'
          ? LessonProgressStatus.InProgress
          : LessonProgressStatus.NotStarted;

    await this.lessonProgressModel.findOneAndUpdate(
      {
        courseId: new Types.ObjectId(courseId),
        moduleId: new Types.ObjectId(moduleId),
        lessonId: lessonObjectId,
        microLessonId: null,
        studentId: studentObjectId,
      },
      this.buildProgressUpdate(studentId, status, snapshot.progressPercent, 0),
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      },
    );
  }

  async getStudentAssignedLessons(studentId: string): Promise<Array<Record<string, unknown>>> {
    const assignedCourseIds = await this.getStudentAccessibleCourseIds(studentId);

    if (!assignedCourseIds.length) {
      return [];
    }

    const courseObjectIds = assignedCourseIds.map((id) => new Types.ObjectId(id));
    const [courses, moduleDocs, lessons, microLessons, progressDocs] = await Promise.all([
      this.courseModel
        .find({
          _id: { $in: courseObjectIds },
          deletedAt: null,
        })
        .sort({ createdAt: -1 })
        .lean(),
      this.moduleModel
        .find({
          courseId: { $in: courseObjectIds },
          deletedAt: null,
        })
        .sort({ order: 1, createdAt: 1 })
        .lean(),
      this.lessonModel
        .find({
          courseId: { $in: courseObjectIds },
          deletedAt: null,
        })
        .sort({ order: 1, createdAt: 1 })
        .lean(),
      this.microLessonModel
        .find({
          courseId: { $in: courseObjectIds },
          deletedAt: null,
        })
        .sort({ order: 1, createdAt: 1 })
        .lean(),
      this.lessonProgressModel
        .find({
          studentId: new Types.ObjectId(studentId),
          courseId: { $in: courseObjectIds },
          deletedAt: null,
        })
        .lean(),
    ]);

    const lessonProgressMap = new Map(
      progressDocs
        .filter((item) => item.lessonId && !item.microLessonId)
        .map((item) => [item.lessonId.toString(), item]),
    );
    const microLessonProgressMap = new Map(
      progressDocs
        .filter((item) => item.microLessonId)
        .map((item) => [item.microLessonId!.toString(), item]),
    );

    return courses.map((course) => {
      const courseModules = moduleDocs
        .filter((moduleItem) => moduleItem.courseId.toString() === course._id.toString())
        .map((moduleItem) => ({
          id: moduleItem._id.toString(),
          title: moduleItem.title,
          description: moduleItem.description ?? '',
          publishStatus: moduleItem.publishStatus,
          lessons: lessons
            .filter((lesson) => lesson.moduleId.toString() === moduleItem._id.toString())
            .map((lesson) => {
              const snapshot = this.buildLessonProgressSnapshot({
                lessonProgress: lessonProgressMap.get(lesson._id.toString()),
                microLessons: microLessons.filter(
                  (microLesson) => microLesson.lessonId.toString() === lesson._id.toString(),
                ),
                microProgressMap: microLessonProgressMap,
              });

              return {
                id: lesson._id.toString(),
                title: lesson.title,
                description: lesson.description ?? '',
                duration: lesson.estimatedDurationMinutes ?? 0,
                publishStatus: lesson.publishStatus,
                status: snapshot.status,
                progressPercent: snapshot.progressPercent,
                completedTopicsCount: snapshot.completedTopicsCount,
                topicsCount: snapshot.topicsCount,
              };
            }),
        }));

      return {
        id: course._id.toString(),
        title: course.title,
        description: course.description,
        subject: course.tags?.[0] ?? '',
        publishStatus: course.publishStatus,
        modules: courseModules,
      };
    });
  }

  async getLessonById(
    lessonId: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const lesson = await this.lessonModel.findById(lessonId).lean();

    if (!lesson || lesson.deletedAt) {
      throw new NotFoundException('Lesson not found');
    }

    const courseId = lesson.courseId.toString();

    if (actor.roles.includes(Role.Teacher)) {
      await this.assertTeacherCourseAccess(courseId, actor);
    }

    if (actor.roles.includes(Role.Student)) {
      await this.assertStudentCourseAccess(courseId, actor.sub);
    }

    const [course, moduleEntity, microLessons, progressDocs] = await Promise.all([
      this.courseModel.findById(lesson.courseId).lean(),
      this.moduleModel.findById(lesson.moduleId).lean(),
      this.microLessonModel
        .find({ lessonId: lesson._id, deletedAt: null })
        .sort({ order: 1 })
        .lean(),
      actor.roles.includes(Role.Student)
        ? this.lessonProgressModel
            .find({
              studentId: new Types.ObjectId(actor.sub),
              lessonId: lesson._id,
              deletedAt: null,
            })
            .lean()
        : Promise.resolve([]),
    ]);

    if (!course || course.deletedAt) {
      throw new NotFoundException('Course not found');
    }

    if (!moduleEntity || moduleEntity.deletedAt) {
      throw new NotFoundException('Topic not found');
    }

    const progressMap = new Map(
      progressDocs.map((item) => [item.microLessonId?.toString() ?? 'lesson', item]),
    );
    const lessonProgress = progressMap.get('lesson');
    const microLessonProgressMap = new Map(
      progressDocs
        .filter((item) => item.microLessonId)
        .map((item) => [item.microLessonId!.toString(), item]),
    );
    const progressSummary = this.buildLessonProgressSnapshot({
      lessonProgress,
      microLessons: microLessons.map((item) => ({ _id: item._id })),
      microProgressMap: microLessonProgressMap,
    });
    const nextTopic = microLessons.find((microLesson) => {
      const status = progressMap.get(microLesson._id.toString())?.status;
      return status !== LessonProgressStatus.Completed;
    });

    return {
      course: {
        id: course._id.toString(),
        title: course.title,
        description: course.description,
        subject: moduleEntity.subject ?? course.tags?.[0] ?? '',
        publishStatus: course.publishStatus,
      },
      module: {
        id: moduleEntity._id.toString(),
        title: moduleEntity.title,
        subject: moduleEntity.subject ?? course.tags?.[0] ?? '',
        description: moduleEntity.description ?? '',
        content: moduleEntity.content ?? '',
        homework: moduleEntity.homework ?? '',
        publishStatus: moduleEntity.publishStatus,
      },
      lesson: {
        id: lesson._id.toString(),
        title: lesson.title,
        description: lesson.description ?? '',
        content: lesson.content ?? '',
        homework: lesson.homework ?? '',
        tags: lesson.tags ?? [],
        estimatedDurationMinutes: lesson.estimatedDurationMinutes ?? 0,
        publishStatus: lesson.publishStatus,
        progressPercent: progressSummary.progressPercent,
        status:
          progressSummary.status === 'completed'
            ? LessonProgressStatus.Completed
            : progressSummary.status === 'in-progress'
              ? LessonProgressStatus.InProgress
              : LessonProgressStatus.NotStarted,
      },
      microLessons: microLessons.map((microLesson) => {
        const progress = progressMap.get(microLesson._id.toString());
        const status =
          progress?.status === LessonProgressStatus.Completed
            ? LessonProgressStatus.Completed
            : progress?.status === LessonProgressStatus.InProgress
              ? LessonProgressStatus.InProgress
              : LessonProgressStatus.NotStarted;

        return {
          id: microLesson._id.toString(),
          title: microLesson.title,
          description: microLesson.description ?? '',
          content: microLesson.content ?? '',
          order: microLesson.order,
          estimatedDurationMinutes: microLesson.estimatedDurationMinutes ?? 0,
          status,
          progressPercent: progress?.progressPercent ?? 0,
        };
      }),
      progressSummary: {
        totalTopics: progressSummary.topicsCount,
        completedTopics: progressSummary.completedTopicsCount,
        progressPercent: progressSummary.progressPercent,
        nextTopicId: nextTopic?._id?.toString(),
      },
    };
  }

  async listTopics(courseId: string, actor: AuthenticatedUser) {
    await this.assertTeacherCourseAccess(courseId, actor);

    return this.moduleModel.find({ courseId, deletedAt: null }).sort({ order: 1 }).lean();
  }

  async createModule(dto: CreateCourseModuleDto, actor: AuthenticatedUser, build?: AiCourseBuildWrite) {
    if (build) await this.getAiBuildCourse(dto.courseId, actor);
    else await this.assertTeacherCourseAccess(dto.courseId, actor);

    const { doc } = await createAiBuildRecord<CourseModuleEntityDocument>(this.moduleModel, {
      ...dto,
      aiGenerated: dto.aiGenerated ?? false,
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    }, build);
    return doc;
  }

  async updateModule(moduleId: string, dto: UpdateCourseModuleDto, actor: AuthenticatedUser) {
    const moduleEntity = await this.moduleModel.findById(moduleId);

    if (!moduleEntity || moduleEntity.deletedAt) {
      throw new NotFoundException('Topic not found');
    }

    await this.assertTeacherCourseAccess(moduleEntity.courseId.toString(), actor);
    Object.assign(moduleEntity, {
      ...dto,
      updatedBy: new Types.ObjectId(actor.sub),
    });
    await moduleEntity.save();

    return moduleEntity;
  }

  async removeModule(moduleId: string, actor: AuthenticatedUser) {
    const moduleEntity = await this.moduleModel.findById(moduleId);

    if (!moduleEntity || moduleEntity.deletedAt) {
      throw new NotFoundException('Topic not found');
    }

    await this.assertTeacherCourseAccess(moduleEntity.courseId.toString(), actor);
    const deletedAt = new Date();
    moduleEntity.deletedAt = deletedAt;
    moduleEntity.updatedBy = new Types.ObjectId(actor.sub);
    await moduleEntity.save();

    const lessons = await this.lessonModel.find({ moduleId: moduleEntity._id, deletedAt: null });
    const lessonIds = lessons.map((lesson) => lesson._id);

    await Promise.all([
      this.lessonModel.updateMany(
        { moduleId: moduleEntity._id, deletedAt: null },
        { deletedAt, updatedBy: new Types.ObjectId(actor.sub) },
      ),
      this.microLessonModel.updateMany(
        { lessonId: { $in: lessonIds }, deletedAt: null },
        { deletedAt, updatedBy: new Types.ObjectId(actor.sub) },
      ),
    ]);

    return { success: true };
  }

  async createLesson(dto: CreateLessonDto, actor: AuthenticatedUser, build?: AiCourseBuildWrite) {
    if (build) await this.getAiBuildCourse(dto.courseId, actor);
    else await this.assertTeacherCourseAccess(dto.courseId, actor);

    const moduleEntity = await this.moduleModel.findById(dto.moduleId);

    if (!moduleEntity || (moduleEntity.deletedAt && (!build || moduleEntity.deletedAt.getTime() !== aiBuildPending.getTime()))) {
      throw new NotFoundException('Topic not found');
    }

    if (moduleEntity.courseId.toString() !== dto.courseId) {
      throw new ForbiddenException('Lesson topic does not belong to the selected course');
    }

    const { doc } = await createAiBuildRecord<LessonDocument>(this.lessonModel, {
      ...dto,
      tags: dto.tags ?? [],
      aiGenerated: dto.aiGenerated ?? false,
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    }, build);
    return doc;
  }

  async updateLesson(lessonId: string, dto: UpdateLessonDto, actor: AuthenticatedUser) {
    const lesson = await this.lessonModel.findById(lessonId);

    if (!lesson || lesson.deletedAt) {
      throw new NotFoundException('Lesson not found');
    }

    await this.assertTeacherCourseAccess(lesson.courseId.toString(), actor);
    Object.assign(lesson, {
      ...dto,
      tags: dto.tags ?? lesson.tags,
      updatedBy: new Types.ObjectId(actor.sub),
    });
    await lesson.save();

    return lesson;
  }

  async removeLesson(lessonId: string, actor: AuthenticatedUser) {
    const lesson = await this.lessonModel.findById(lessonId);

    if (!lesson || lesson.deletedAt) {
      throw new NotFoundException('Lesson not found');
    }

    await this.assertTeacherCourseAccess(lesson.courseId.toString(), actor);
    const deletedAt = new Date();
    lesson.deletedAt = deletedAt;
    lesson.updatedBy = new Types.ObjectId(actor.sub);
    await lesson.save();

    await this.microLessonModel.updateMany(
      { lessonId: lesson._id, deletedAt: null },
      { deletedAt, updatedBy: new Types.ObjectId(actor.sub) },
    );

    return { success: true };
  }

  async getLessonStatistics(lessonId: string, actor: AuthenticatedUser) {
    const lesson = await this.lessonModel.findById(lessonId);

    if (!lesson || lesson.deletedAt) {
      throw new NotFoundException('Lesson not found');
    }

    await this.assertTeacherCourseAccess(lesson.courseId.toString(), actor);
    const progressItems = await this.lessonProgressModel
      .find({ lessonId: lesson._id, deletedAt: null })
      .lean();

    return {
      lessonId: lesson.id,
      title: lesson.title,
      completedCount: progressItems.filter((item) => item.status === LessonProgressStatus.Completed)
        .length,
      inProgressCount: progressItems.filter(
        (item) => item.status === LessonProgressStatus.InProgress,
      ).length,
      notStartedCount: progressItems.filter(
        (item) => item.status === LessonProgressStatus.NotStarted,
      ).length,
      averageProgress: progressItems.length
        ? Math.round(
            progressItems.reduce((sum, item) => sum + item.progressPercent, 0) /
              progressItems.length,
          )
        : 0,
    };
  }

  async createMicroLesson(dto: CreateMicroLessonDto, actor: AuthenticatedUser) {
    const lesson = await this.lessonModel.findById(dto.lessonId);

    if (!lesson || lesson.deletedAt) {
      throw new NotFoundException('Lesson not found');
    }

    await this.assertTeacherCourseAccess(lesson.courseId.toString(), actor);

    return this.microLessonModel.create({
      ...dto,
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });
  }

  async updateProgress(studentId: string, dto: UpdateProgressDto) {
    await this.assertStudentCourseAccess(dto.courseId, studentId);

    const query = {
      courseId: new Types.ObjectId(dto.courseId),
      moduleId: new Types.ObjectId(dto.moduleId),
      lessonId: new Types.ObjectId(dto.lessonId),
      microLessonId: dto.microLessonId ? new Types.ObjectId(dto.microLessonId) : null,
      studentId: new Types.ObjectId(studentId),
    };

    await this.lessonProgressModel.findOneAndUpdate(
      query,
      this.buildProgressUpdate(
        studentId,
        dto.status,
        dto.progressPercent ?? (dto.status === LessonProgressStatus.Completed ? 100 : 0),
        dto.timeSpentSeconds ?? 0,
      ),
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      },
    );

    if (dto.microLessonId) {
      await this.syncLessonProgressFromMicroLessons({
        courseId: dto.courseId,
        moduleId: dto.moduleId,
        lessonId: dto.lessonId,
        studentId,
      });
    }

    await this.refreshEnrollmentProgress(dto.courseId, studentId);

    return { success: true };
  }

  private async refreshEnrollmentProgress(courseId: string, studentId: string) {
    const [lessonCount, microLessonCount, completedItems] = await Promise.all([
      this.lessonModel.countDocuments({ courseId, deletedAt: null }),
      this.microLessonModel.countDocuments({ courseId, deletedAt: null }),
      this.lessonProgressModel.find({
        courseId,
        studentId,
        status: LessonProgressStatus.Completed,
        deletedAt: null,
      }),
    ]);

    const totalUnits = lessonCount + microLessonCount;
    const completedLessons = completedItems.filter((item) => !item.microLessonId).length;
    const completedMicroLessons = completedItems.filter((item) => !!item.microLessonId).length;
    const completedCount = completedLessons + completedMicroLessons;
    const progressPercent =
      totalUnits === 0 ? 0 : Math.min(100, Math.round((completedCount / totalUnits) * 100));

    await this.enrollmentModel.findOneAndUpdate(
      {
        courseId: new Types.ObjectId(courseId),
        studentId: new Types.ObjectId(studentId),
        deletedAt: null,
      },
      {
        progressPercent,
        completedLessonsCount: completedLessons,
        completedMicroLessonsCount: completedMicroLessons,
        status: progressPercent >= 100 ? EnrollmentStatus.Completed : EnrollmentStatus.Active,
        lastActivityAt: new Date(),
      },
      { upsert: false },
    );
  }

  async getRecommendedNext(courseId: string, studentId: string) {
    await this.assertStudentCourseAccess(courseId, studentId);

    const [modules, lessons, microLessons, progressRecords] = await Promise.all([
      this.moduleModel.find({ courseId, deletedAt: null }).sort({ order: 1 }).lean(),
      this.lessonModel.find({ courseId, deletedAt: null }).sort({ order: 1 }).lean(),
      this.microLessonModel.find({ courseId, deletedAt: null }).sort({ order: 1 }).lean(),
      this.lessonProgressModel.find({ courseId, studentId, deletedAt: null }).lean(),
    ]);

    const progressMap = new Map(
      progressRecords.map((item) => [
        `${item.lessonId.toString()}:${item.microLessonId?.toString() ?? 'lesson'}`,
        item.status,
      ]),
    );

    for (const moduleEntity of modules) {
      const moduleLessons = lessons.filter(
        (lesson) => lesson.moduleId.toString() === moduleEntity._id.toString(),
      );

      for (const lesson of moduleLessons) {
        const lessonMicroLessons = microLessons.filter(
          (micro) => micro.lessonId.toString() === lesson._id.toString(),
        );

        for (const microLesson of lessonMicroLessons) {
          const key = `${lesson._id.toString()}:${microLesson._id.toString()}`;
          if (progressMap.get(key) !== LessonProgressStatus.Completed) {
            return {
              type: 'micro_lesson',
              topic: moduleEntity,
              lesson,
              item: microLesson,
            };
          }
        }

        const lessonKey = `${lesson._id.toString()}:lesson`;
        if (progressMap.get(lessonKey) !== LessonProgressStatus.Completed) {
          return {
            type: 'lesson',
            topic: moduleEntity,
            lesson,
            item: lesson,
          };
        }
      }
    }

    return {
      type: 'completed',
      message: 'Course fully completed',
    };
  }
}
