import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { Course, CourseDocument } from '../courses/schemas/course.schema';
import {
  CourseModuleEntity,
  CourseModuleEntityDocument,
} from '../courses/schemas/course-module.schema';
import {
  Enrollment,
  EnrollmentDocument,
  EnrollmentStatus,
} from '../courses/schemas/enrollment.schema';
import {
  LessonProgress,
  LessonProgressDocument,
  LessonProgressStatus,
} from '../courses/schemas/lesson-progress.schema';
import { Lesson, LessonDocument } from '../courses/schemas/lesson.schema';
import { Group, GroupDocument } from '../groups/schemas/group.schema';
import { CourseTest, CourseTestDocument } from '../tests/schemas/course-test.schema';
import {
  TestAttempt,
  TestAttemptDocument,
  TestAttemptStatus,
} from '../tests/schemas/test-attempt.schema';
import { User, UserDocument } from '../users/schemas/user.schema';

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectModel(Group.name)
    private readonly groupModel: Model<GroupDocument>,
    @InjectModel(Course.name)
    private readonly courseModel: Model<CourseDocument>,
    @InjectModel(CourseModuleEntity.name)
    private readonly moduleModel: Model<CourseModuleEntityDocument>,
    @InjectModel(Lesson.name)
    private readonly lessonModel: Model<LessonDocument>,
    @InjectModel(Enrollment.name)
    private readonly enrollmentModel: Model<EnrollmentDocument>,
    @InjectModel(LessonProgress.name)
    private readonly lessonProgressModel: Model<LessonProgressDocument>,
    @InjectModel(CourseTest.name)
    private readonly courseTestModel: Model<CourseTestDocument>,
    @InjectModel(TestAttempt.name)
    private readonly testAttemptModel: Model<TestAttemptDocument>,
  ) {}

  private async getStudentAccessibleCourseIds(studentId: string): Promise<string[]> {
    const [groups, enrollments] = await Promise.all([
      this.groupModel
        .find({
          studentIds: new Types.ObjectId(studentId),
          isActive: true,
          deletedAt: null,
        })
        .select({ courseIds: 1 })
        .lean(),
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
        ...groups.flatMap((group) => group.courseIds.map((courseId) => courseId.toString())),
        ...enrollments.map((item) => item.courseId.toString()),
      ]),
    );
  }

  async getStudentDashboard(actor: AuthenticatedUser): Promise<Record<string, unknown>> {
    const groups = await this.groupModel.find({
      studentIds: new Types.ObjectId(actor.sub),
      isActive: true,
      deletedAt: null,
    }).lean();
    const assignedCourseIds = await this.getStudentAccessibleCourseIds(actor.sub);

    const [enrollments, recentProgress, attempts, assignedLessonsCount] = await Promise.all([
      this.enrollmentModel
        .find({
          studentId: new Types.ObjectId(actor.sub),
          courseId: { $in: assignedCourseIds.map((id) => new Types.ObjectId(id)) },
          status: { $in: [EnrollmentStatus.Active, EnrollmentStatus.Completed] },
          deletedAt: null,
        })
        .lean(),
      this.lessonProgressModel
        .find({
          studentId: new Types.ObjectId(actor.sub),
          courseId: { $in: assignedCourseIds.map((id) => new Types.ObjectId(id)) },
          deletedAt: null,
        })
        .sort({ updatedAt: -1 })
        .limit(10)
        .lean(),
      this.testAttemptModel
        .find({
          studentId: new Types.ObjectId(actor.sub),
          courseId: { $in: assignedCourseIds.map((id) => new Types.ObjectId(id)) },
          status: TestAttemptStatus.Completed,
          deletedAt: null,
        })
        .sort({ submittedAt: -1 })
        .limit(10)
        .lean(),
      this.lessonModel.countDocuments({
        courseId: { $in: assignedCourseIds.map((id) => new Types.ObjectId(id)) },
        deletedAt: null,
      }),
    ]);

    const progressPercentage = enrollments.length
      ? Math.round(
          enrollments.reduce((sum, item) => sum + item.progressPercent, 0) / enrollments.length,
        )
      : 0;
    const inProgressLessonsCount = recentProgress.filter(
      (item) => item.status === LessonProgressStatus.InProgress,
    ).length;
    const averageScore = attempts.length
      ? Math.round(attempts.reduce((sum, item) => sum + item.score, 0) / attempts.length)
      : 0;

    const recentActivity = [
      ...recentProgress.map((item) => ({ type: 'lesson_progress', updatedAt: item.updatedAt, payload: item })),
      ...attempts.map((item) => ({ type: 'test_result', updatedAt: item.submittedAt ?? item.updatedAt, payload: item })),
    ]
      .sort((a, b) => new Date(b.updatedAt ?? 0).getTime() - new Date(a.updatedAt ?? 0).getTime())
      .slice(0, 10);

    return {
      groupCount: groups.length,
      assignedLessonsCount,
      progressPercentage,
      inProgressLessonsCount,
      averageScore,
      recentActivity,
      quickLinks: [
        { key: 'assigned_lessons', path: '/student/lessons' },
        { key: 'tests', path: '/student/tests' },
        { key: 'statistics', path: '/student/statistics' },
      ],
    };
  }

  async getStudentStatistics(actor: AuthenticatedUser) {
    const groups = await this.groupModel.find({
      studentIds: new Types.ObjectId(actor.sub),
      isActive: true,
      deletedAt: null,
    }).lean();
    const assignedCourseIds = await this.getStudentAccessibleCourseIds(actor.sub);
    const [lessons, progressRecords, attempts] = await Promise.all([
      this.lessonModel
        .find({
          courseId: { $in: assignedCourseIds.map((id) => new Types.ObjectId(id)) },
          deletedAt: null,
        })
        .sort({ createdAt: -1 })
        .lean(),
      this.lessonProgressModel
        .find({
          studentId: new Types.ObjectId(actor.sub),
          courseId: { $in: assignedCourseIds.map((id) => new Types.ObjectId(id)) },
          deletedAt: null,
        })
        .lean(),
      this.testAttemptModel
        .find({
          studentId: new Types.ObjectId(actor.sub),
          courseId: { $in: assignedCourseIds.map((id) => new Types.ObjectId(id)) },
          status: TestAttemptStatus.Completed,
          deletedAt: null,
        })
        .sort({ submittedAt: -1 })
        .lean(),
    ]);

    const latestLessonProgress = new Map<
      string,
      { status: LessonProgressStatus; progressPercent: number; updatedAt?: Date }
    >();
    for (const progress of progressRecords) {
      latestLessonProgress.set(progress.lessonId.toString(), {
        status: progress.status,
        progressPercent: progress.progressPercent,
        updatedAt: progress.updatedAt,
      });
    }

    const completedLessons = progressRecords.filter(
      (item) => item.status === LessonProgressStatus.Completed && !item.microLessonId,
    ).length;
    const inProgressLessons = progressRecords.filter(
      (item) => item.status === LessonProgressStatus.InProgress && !item.microLessonId,
    ).length;
    const averageScore = attempts.length
      ? Math.round(attempts.reduce((sum, item) => sum + item.score, 0) / attempts.length)
      : 0;

    return {
      assignedLessons: lessons.length,
      completedLessons,
      inProgressLessons,
      averageScore,
      testResults: attempts,
      lessonStatusTable: lessons.map((lesson) => {
        const progress = latestLessonProgress.get(lesson._id.toString());
        return {
          lessonId: lesson._id,
          title: lesson.title,
          status: progress?.status ?? LessonProgressStatus.NotStarted,
          progressPercent: progress?.progressPercent ?? 0,
          updatedAt: progress?.updatedAt ?? null,
        };
      }),
    };
  }

  async getTeacherDashboard(actor: AuthenticatedUser) {
    const groups = await this.groupModel
      .find({ teacherId: new Types.ObjectId(actor.sub), deletedAt: null })
      .lean();
    const courseIds = Array.from(
      new Set(groups.flatMap((group) => group.courseIds.map((courseId) => courseId.toString()))),
    );
    const uniqueStudentIds = Array.from(
      new Set(groups.flatMap((group) => group.studentIds.map((studentId) => studentId.toString()))),
    );

    const [
      lessonsCount,
      aiGeneratedCourses,
      aiGeneratedTopics,
      aiGeneratedLessons,
      testsCount,
      recentStudentActivity,
      recentTestResults,
      topLessons,
    ] = await Promise.all([
      this.lessonModel.countDocuments({
        courseId: { $in: courseIds.map((id) => new Types.ObjectId(id)) },
        deletedAt: null,
      }),
      this.courseModel.countDocuments({
        _id: { $in: courseIds.map((id) => new Types.ObjectId(id)) },
        aiGenerated: true,
        deletedAt: null,
      }),
      this.moduleModel.countDocuments({
        courseId: { $in: courseIds.map((id) => new Types.ObjectId(id)) },
        aiGenerated: true,
        deletedAt: null,
      }),
      this.lessonModel.countDocuments({
        courseId: { $in: courseIds.map((id) => new Types.ObjectId(id)) },
        aiGenerated: true,
        deletedAt: null,
      }),
      this.courseTestModel.countDocuments({
        teacherId: new Types.ObjectId(actor.sub),
        deletedAt: null,
      }),
      this.lessonProgressModel
        .find({
          courseId: { $in: courseIds.map((id) => new Types.ObjectId(id)) },
          studentId: { $in: uniqueStudentIds.map((id) => new Types.ObjectId(id)) },
          deletedAt: null,
        })
        .sort({ updatedAt: -1 })
        .limit(10)
        .lean(),
      this.testAttemptModel
        .find({
          courseId: { $in: courseIds.map((id) => new Types.ObjectId(id)) },
          status: TestAttemptStatus.Completed,
          deletedAt: null,
        })
        .sort({ submittedAt: -1 })
        .limit(10)
        .lean(),
      this.lessonProgressModel.aggregate([
        {
          $match: {
            courseId: { $in: courseIds.map((id) => new Types.ObjectId(id)) },
            status: LessonProgressStatus.Completed,
            deletedAt: null,
          },
        },
        {
          $group: {
            _id: '$lessonId',
            completions: { $sum: 1 },
          },
        },
        { $sort: { completions: -1 } },
        { $limit: 5 },
      ]),
    ]);

    const topLessonIds = topLessons.map((item) => item._id).filter(Boolean);
    const topLessonDocs = topLessonIds.length
      ? await this.lessonModel.find({ _id: { $in: topLessonIds } }).lean()
      : [];

    return {
      groupsCount: groups.length,
      uniqueStudentsCount: uniqueStudentIds.length,
      lessonsCount,
      aiGeneratedLessonsCount: aiGeneratedCourses + aiGeneratedTopics + aiGeneratedLessons,
      testsCount,
      recentStudentActivity,
      topLessonsByCompletion: topLessons.map((item) => ({
        lessonId: item._id,
        completions: item.completions,
        lesson: topLessonDocs.find((lesson) => lesson._id.toString() === item._id?.toString()),
      })),
      recentTestResults,
    };
  }

  async getTeacherStudentStatistics(actor: AuthenticatedUser, studentId: string) {
    const linkedGroup = await this.groupModel.findOne({
      teacherId: new Types.ObjectId(actor.sub),
      studentIds: new Types.ObjectId(studentId),
      isActive: true,
      deletedAt: null,
    });

    if (!linkedGroup) {
      throw new ForbiddenException('Student is not linked to this teacher');
    }

    const teacherGroups = await this.groupModel
      .find({
        teacherId: new Types.ObjectId(actor.sub),
        studentIds: new Types.ObjectId(studentId),
        isActive: true,
        deletedAt: null,
      })
      .lean();
    const assignedCourseIds = Array.from(
      new Set(teacherGroups.flatMap((group) => group.courseIds.map((courseId) => courseId.toString()))),
    );

    const [progressRecords, attempts] = await Promise.all([
      this.lessonProgressModel
        .find({
          studentId: new Types.ObjectId(studentId),
          courseId: { $in: assignedCourseIds.map((id) => new Types.ObjectId(id)) },
          deletedAt: null,
        })
        .sort({ updatedAt: -1 })
        .lean(),
      this.testAttemptModel
        .find({
          studentId: new Types.ObjectId(studentId),
          courseId: { $in: assignedCourseIds.map((id) => new Types.ObjectId(id)) },
          status: TestAttemptStatus.Completed,
          deletedAt: null,
        })
        .sort({ submittedAt: -1 })
        .lean(),
    ]);

    return {
      studentId,
      assignedCoursesCount: assignedCourseIds.length,
      completedLessonsCount: progressRecords.filter(
        (item) => item.status === LessonProgressStatus.Completed && !item.microLessonId,
      ).length,
      inProgressLessonsCount: progressRecords.filter(
        (item) => item.status === LessonProgressStatus.InProgress && !item.microLessonId,
      ).length,
      averageScore: attempts.length
        ? Math.round(attempts.reduce((sum, item) => sum + item.score, 0) / attempts.length)
        : 0,
      recentProgress: progressRecords.slice(0, 10),
      recentTestResults: attempts.slice(0, 10),
    };
  }

  async getAdminDashboard() {
    const [
      users,
      groupsCount,
      coursesCount,
      lessonsCount,
      aiGeneratedCourses,
      aiGeneratedTopics,
      aiGeneratedLessons,
    ] = await Promise.all([
      this.userModel.find({ deletedAt: null }).lean(),
      this.groupModel.countDocuments({ deletedAt: null }),
      this.courseModel.countDocuments({ deletedAt: null }),
      this.lessonModel.countDocuments({ deletedAt: null }),
      this.courseModel.countDocuments({ deletedAt: null, aiGenerated: true }),
      this.moduleModel.countDocuments({ deletedAt: null, aiGenerated: true }),
      this.lessonModel.countDocuments({ deletedAt: null, aiGenerated: true }),
    ]);

    return {
      totalUsers: users.length,
      teachersCount: users.filter((user) => user.roles.includes(Role.Teacher)).length,
      studentsCount: users.filter((user) => user.roles.includes(Role.Student)).length,
      groupsCount,
      coursesCount,
      lessonsCount,
      aiGeneratedLessonsCount: aiGeneratedCourses + aiGeneratedTopics + aiGeneratedLessons,
    };
  }

  async getModeratorDashboard() {
    const [coursesCount, lessonsCount, usersCount] = await Promise.all([
      this.courseModel.countDocuments({ deletedAt: null }),
      this.lessonModel.countDocuments({ deletedAt: null }),
      this.userModel.countDocuments({ deletedAt: null, isActive: true }),
    ]);

    return {
      queueCount: 0,
      complaintsCount: 0,
      restrictedUsersCount: 0,
      contentScope: {
        coursesCount,
        lessonsCount,
        usersCount,
      },
      queue: [],
    };
  }

  async getExpertDashboard() {
    const [coursesCount, modulesCount, testsCount] = await Promise.all([
      this.courseModel.countDocuments({ deletedAt: null }),
      this.moduleModel.countDocuments({ deletedAt: null }),
      this.courseTestModel.countDocuments({ deletedAt: null }),
    ]);

    return {
      qualityAuditCount: coursesCount,
      rubricApprovalCount: testsCount,
      methodicalTemplateCount: modulesCount,
      pilotAnalysis: [],
      recommendations: [
        'Har bir fizika modulida nazariya, virtual tajriba, mikro-quiz va refleksiya bosqichlari aniq ajratilsin.',
        'AI yaratgan rubrika yoki tavsiya yakuniy baho sifatida ishlatilmasin; o‘qituvchi yoki ekspert tasdig‘i talab qilinsin.',
      ],
    };
  }

  async getReportsDashboard() {
    const [coursesCount, enrollmentsCount, completedAttemptsCount] = await Promise.all([
      this.courseModel.countDocuments({ deletedAt: null }),
      this.enrollmentModel.countDocuments({ deletedAt: null }),
      this.testAttemptModel.countDocuments({
        deletedAt: null,
        status: TestAttemptStatus.Completed,
      }),
    ]);

    return {
      privacy: 'Aggregated report view. Student-level conclusions require teacher or expert confirmation.',
      coursesCount,
      enrollmentsCount,
      completedAttemptsCount,
      exports: {
        csv: '/api/analytics/export.csv',
        xlsx: '/api/analytics/export.xlsx',
      },
      reports: ['individual_progress', 'group_progress', 'module_results', 'monitoring', 'competence_map'],
    };
  }
}
