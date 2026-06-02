import { ForbiddenException } from '@nestjs/common';
import { PublishStatus } from '../src/common/enums/publish-status.enum';
import { Role } from '../src/common/enums/role.enum';
import { CoursesService } from '../src/modules/courses/courses.service';
import { LessonProgressStatus } from '../src/modules/courses/schemas/lesson-progress.schema';

describe('CoursesService', () => {
  it('creates an admin course with assigned teachers and keeps the primary teacher assigned', async () => {
    const primaryTeacherId = '507f1f77bcf86cd799439021';
    const additionalTeacherId = '507f1f77bcf86cd799439022';
    const courseModel = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'course-1' }),
    };
    const auditService = { log: jest.fn().mockResolvedValue(undefined) };
    const service = new CoursesService(
      courseModel as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      auditService as any,
    );

    await service.createCourse(
      {
        title: 'Assigned course',
        slug: 'assigned-course',
        description: 'Course description',
        teacherId: primaryTeacherId,
        assignedTeacherIds: [primaryTeacherId, additionalTeacherId],
      },
      {
        sub: '507f1f77bcf86cd799439099',
        email: 'admin@inklusteam.uz',
        roles: [Role.Admin],
      },
    );

    expect(courseModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        teacherId: expect.objectContaining({}),
        assignedTeacherIds: expect.arrayContaining([
          expect.objectContaining({}),
          expect.objectContaining({}),
        ]),
      }),
    );
    const savedCourse = courseModel.create.mock.calls[0][0];
    expect(savedCourse.teacherId.toString()).toBe(primaryTeacherId);
    expect(
      savedCourse.assignedTeacherIds.map((id: { toString: () => string }) => id.toString()),
    ).toEqual([primaryTeacherId, additionalTeacherId]);
  });

  it('creates an admin course without selected teachers', async () => {
    const adminId = '507f1f77bcf86cd799439099';
    const courseModel = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'course-1' }),
    };
    const service = new CoursesService(
      courseModel as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      { log: jest.fn().mockResolvedValue(undefined) } as any,
    );

    await service.createCourse(
      {
        title: 'Unassigned course',
        slug: 'unassigned-course',
        description: 'Course description',
      },
      {
        sub: adminId,
        email: 'admin@inklusteam.uz',
        roles: [Role.Admin],
      },
    );

    const savedCourse = courseModel.create.mock.calls[0][0];
    expect(savedCourse.teacherId.toString()).toBe(adminId);
    expect(
      savedCourse.assignedTeacherIds.map((id: { toString: () => string }) => id.toString()),
    ).toEqual([adminId]);
  });

  it('updates assigned teachers for an admin course without duplicates', async () => {
    const primaryTeacherId = '507f1f77bcf86cd799439021';
    const additionalTeacherId = '507f1f77bcf86cd799439022';
    const course = {
      _id: '507f1f77bcf86cd799439011',
      slug: 'assigned-course',
      title: 'Assigned course',
      description: 'Course description',
      tags: [],
      locale: 'uz',
      teacherId: { toString: () => primaryTeacherId },
      assignedTeacherIds: [{ toString: () => primaryTeacherId }],
      save: jest.fn().mockResolvedValue(undefined),
    };
    const service = new CoursesService(
      { findById: jest.fn().mockResolvedValue(course) } as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );

    await service.updateCourse(
      course._id,
      { assignedTeacherIds: [primaryTeacherId, additionalTeacherId, additionalTeacherId] },
      {
        sub: '507f1f77bcf86cd799439099',
        email: 'admin@inklusteam.uz',
        roles: [Role.Admin],
      },
    );

    expect(course.assignedTeacherIds.map((id) => id.toString())).toEqual([
      primaryTeacherId,
      additionalTeacherId,
    ]);
    expect(course.save).toHaveBeenCalled();
  });

  it('returns assigned teacher details for admin course editing', async () => {
    const courseId = '507f1f77bcf86cd799439011';
    const teacherId = '507f1f77bcf86cd799439021';
    const courseModel = {
      findById: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: courseId,
          title: 'Assigned course',
          description: 'Course description',
          deletedAt: null,
          teacherId: { toString: () => teacherId },
          assignedTeacherIds: [{ toString: () => teacherId }],
        }),
      }),
      populate: jest.fn().mockImplementation(async (courses) =>
        courses.map((course: Record<string, unknown>) => ({
          ...course,
          assignedTeacherIds: [
            {
              _id: teacherId,
              firstName: 'Ali',
              lastName: 'Valiyev',
              email: 'teacher@inklusteam.uz',
            },
          ],
        })),
      ),
    };
    const service = new CoursesService(
      courseModel as any,
      {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) }),
        }),
      } as any,
      {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) }),
        }),
      } as any,
      {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([]) }),
        }),
      } as any,
      { countDocuments: jest.fn().mockResolvedValue(0) } as any,
      {} as any,
      {} as any,
      {} as any,
    );

    const result = await service.getCourseById(courseId, {
      sub: '507f1f77bcf86cd799439099',
      email: 'admin@inklusteam.uz',
      roles: [Role.Admin],
    });

    expect(result).toMatchObject({
      assignedTeachers: [
        {
          _id: teacherId,
          firstName: 'Ali',
          lastName: 'Valiyev',
          email: 'teacher@inklusteam.uz',
        },
      ],
    });
  });

  it('recommends the first incomplete micro lesson for an assigned student', async () => {
    const courseId = '507f1f77bcf86cd799439011';
    const studentId = '507f1f77bcf86cd799439099';
    const service = new CoursesService(
      {} as any,
      {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([{ _id: 'module-1', title: 'M1' }]),
          }),
        }),
      } as any,
      {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            lean: jest
              .fn()
              .mockResolvedValue([{ _id: 'lesson-1', moduleId: 'module-1', title: 'L1' }]),
          }),
        }),
      } as any,
      {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([
              { _id: 'micro-1', lessonId: 'lesson-1', title: 'Micro 1' },
              { _id: 'micro-2', lessonId: 'lesson-1', title: 'Micro 2' },
            ]),
          }),
        }),
      } as any,
      { exists: jest.fn().mockResolvedValue(null) } as any,
      {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([
            {
              lessonId: 'lesson-1',
              microLessonId: 'micro-1',
              status: LessonProgressStatus.Completed,
            },
          ]),
        }),
      } as any,
      {
        isCourseAssignedToStudent: jest.fn().mockResolvedValue(true),
        getStudentAssignedCourseIds: jest.fn(),
      } as any,
      { log: jest.fn() } as any,
    );

    const result = await service.getRecommendedNext(courseId, studentId);

    expect(result).toMatchObject({
      type: 'micro_lesson',
      item: { _id: 'micro-2' },
    });
  });

  it('allows a course owner teacher to access course content management', async () => {
    const courseModel = {
      findById: jest.fn().mockResolvedValue({
        id: 'course-1',
        deletedAt: null,
        teacherId: { toString: () => '507f1f77bcf86cd799439099' },
        assignedTeacherIds: [],
      }),
    };

    const service = new CoursesService(
      courseModel as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      { isCourseAssignedToStudent: jest.fn(), getStudentAssignedCourseIds: jest.fn() } as any,
      { log: jest.fn() } as any,
    );

    await expect(
      service.assertTeacherCourseAccess('course-1', {
        sub: '507f1f77bcf86cd799439099',
        email: 'teacher@inklusteam.uz',
        roles: [Role.Teacher],
      }),
    ).resolves.toBeDefined();
  });

  it('blocks another teacher from managing a foreign course', async () => {
    const courseModel = {
      findById: jest.fn().mockResolvedValue({
        id: 'course-1',
        deletedAt: null,
        teacherId: { toString: () => '507f1f77bcf86cd799439098' },
        assignedTeacherIds: [],
      }),
    };

    const service = new CoursesService(
      courseModel as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      { isCourseAssignedToStudent: jest.fn(), getStudentAssignedCourseIds: jest.fn() } as any,
      { log: jest.fn() } as any,
    );

    await expect(
      service.assertTeacherCourseAccess('course-1', {
        sub: '507f1f77bcf86cd799439099',
        email: 'teacher@inklusteam.uz',
        roles: [Role.Teacher],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('lists assigned student courses even when the course is still draft', async () => {
    const assignedCourseId = '507f1f77bcf86cd799439011';
    const courseModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue([
                {
                  _id: assignedCourseId,
                  title: 'Draft course',
                  publishStatus: PublishStatus.Draft,
                  deletedAt: null,
                },
              ]),
            }),
          }),
        }),
      }),
      countDocuments: jest.fn().mockResolvedValue(1),
    };

    const service = new CoursesService(
      courseModel as any,
      {} as any,
      {} as any,
      {} as any,
      {
        find: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([]),
          }),
        }),
      } as any,
      {} as any,
      {
        getStudentAssignedCourseIds: jest.fn().mockResolvedValue([assignedCourseId]),
        isCourseAssignedToStudent: jest.fn(),
      } as any,
      { log: jest.fn() } as any,
    );

    const result = await service.listCourses({ page: 1, limit: 20 } as any, {
      sub: '507f1f77bcf86cd799439099',
      email: 'student@inklusteam.uz',
      roles: [Role.Student],
    });

    expect(courseModel.find).toHaveBeenCalledWith(
      expect.objectContaining({
        deletedAt: null,
        _id: { $in: [expect.anything()] },
      }),
    );
    expect(result.items).toHaveLength(1);
  });

  it('returns assigned lessons for a student through active group courses', async () => {
    const courseId = '507f1f77bcf86cd799439011';
    const moduleId = '507f1f77bcf86cd799439012';
    const lessonId = '507f1f77bcf86cd799439013';

    const service = new CoursesService(
      {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([
              {
                _id: courseId,
                title: 'Biologiya',
                description: 'Kurs tavsifi',
                publishStatus: PublishStatus.Draft,
                deletedAt: null,
              },
            ]),
          }),
        }),
      } as any,
      {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([
              {
                _id: moduleId,
                courseId,
                title: 'Hujayra',
                description: 'Mavzu',
              },
            ]),
          }),
        }),
      } as any,
      {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([
              {
                _id: lessonId,
                courseId,
                moduleId,
                title: 'Hujayra tuzilishi',
                description: 'Dars',
                estimatedDurationMinutes: 45,
              },
            ]),
          }),
        }),
      } as any,
      {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([]),
          }),
        }),
      } as any,
      {
        find: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([]),
          }),
        }),
      } as any,
      {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([
            {
              lessonId,
              status: LessonProgressStatus.InProgress,
              progressPercent: 55,
            },
          ]),
        }),
      } as any,
      {
        getStudentAssignedCourseIds: jest.fn().mockResolvedValue([courseId]),
        isCourseAssignedToStudent: jest.fn(),
      } as any,
      { log: jest.fn() } as any,
    );

    const result = await service.getStudentAssignedLessons('507f1f77bcf86cd799439099');

    expect(result).toEqual([
      {
        id: courseId,
        title: 'Biologiya',
        description: 'Kurs tavsifi',
        subject: '',
        publishStatus: PublishStatus.Draft,
        modules: [
          {
            id: moduleId,
            title: 'Hujayra',
            description: 'Mavzu',
            publishStatus: undefined,
            lessons: [
              {
                id: lessonId,
                title: 'Hujayra tuzilishi',
                description: 'Dars',
                duration: 45,
                publishStatus: undefined,
                status: 'in-progress',
                progressPercent: 55,
                completedTopicsCount: 0,
                topicsCount: 1,
              },
            ],
          },
        ],
      },
    ]);
  });

  it('syncs lesson progress after completing the last micro lesson', async () => {
    const lessonProgressModel = {
      findOneAndUpdate: jest.fn().mockResolvedValue({}),
      find: jest.fn().mockImplementation((query?: { microLessonId?: { $ne: null } }) => {
        if (query?.microLessonId) {
          return {
            lean: jest.fn().mockResolvedValue([
              {
                lessonId: '507f1f77bcf86cd799439013',
                microLessonId: '507f1f77bcf86cd799439014',
                status: LessonProgressStatus.Completed,
              },
              {
                lessonId: '507f1f77bcf86cd799439013',
                microLessonId: '507f1f77bcf86cd799439015',
                status: LessonProgressStatus.Completed,
              },
            ]),
          };
        }

        return Promise.resolve([
          {
            lessonId: '507f1f77bcf86cd799439013',
            microLessonId: '507f1f77bcf86cd799439014',
            status: LessonProgressStatus.Completed,
          },
          {
            lessonId: '507f1f77bcf86cd799439013',
            microLessonId: '507f1f77bcf86cd799439015',
            status: LessonProgressStatus.Completed,
          },
          {
            lessonId: '507f1f77bcf86cd799439013',
            microLessonId: null,
            status: LessonProgressStatus.Completed,
          },
        ]);
      }),
    };

    const service = new CoursesService(
      {} as any,
      {} as any,
      {
        countDocuments: jest.fn().mockResolvedValue(1),
      } as any,
      {
        find: jest.fn().mockReturnValue({
          lean: jest
            .fn()
            .mockResolvedValue([
              { _id: '507f1f77bcf86cd799439014' },
              { _id: '507f1f77bcf86cd799439015' },
            ]),
        }),
        countDocuments: jest.fn().mockResolvedValue(2),
      } as any,
      {
        exists: jest.fn().mockResolvedValue(null),
        findOneAndUpdate: jest.fn().mockResolvedValue({}),
      } as any,
      lessonProgressModel as any,
      {
        isCourseAssignedToStudent: jest.fn().mockResolvedValue(true),
        getStudentAssignedCourseIds: jest.fn(),
      } as any,
      { log: jest.fn() } as any,
    );

    await service.updateProgress('507f1f77bcf86cd799439099', {
      courseId: '507f1f77bcf86cd799439011',
      moduleId: '507f1f77bcf86cd799439012',
      lessonId: '507f1f77bcf86cd799439013',
      microLessonId: '507f1f77bcf86cd799439015',
      status: LessonProgressStatus.Completed,
      progressPercent: 100,
    });

    expect(lessonProgressModel.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        microLessonId: null,
      }),
      expect.objectContaining({
        $set: expect.objectContaining({
          status: LessonProgressStatus.Completed,
          progressPercent: 100,
        }),
      }),
      expect.objectContaining({
        upsert: true,
      }),
    );
  });

  it('allows an assigned student to read a draft course detail', async () => {
    const courseId = '507f1f77bcf86cd799439021';
    const courseModel = {
      findById: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: courseId,
          deletedAt: null,
          title: 'Draft course',
          publishStatus: PublishStatus.Draft,
        }),
      }),
    };
    const moduleModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([{ _id: 'module-1', courseId, title: 'Topic 1' }]),
        }),
      }),
    };
    const lessonModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest
            .fn()
            .mockResolvedValue([
              { _id: 'lesson-1', courseId, moduleId: 'module-1', title: 'Lesson 1' },
            ]),
        }),
      }),
    };
    const microLessonModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([]),
        }),
      }),
    };

    const service = new CoursesService(
      courseModel as any,
      moduleModel as any,
      lessonModel as any,
      microLessonModel as any,
      {
        exists: jest.fn().mockResolvedValue(null),
        countDocuments: jest.fn().mockResolvedValue(0),
      } as any,
      {} as any,
      {
        isCourseAssignedToStudent: jest.fn().mockResolvedValue(true),
        getStudentAssignedCourseIds: jest.fn(),
      } as any,
      { log: jest.fn() } as any,
    );

    const result = await service.getCourseById(courseId, {
      sub: '507f1f77bcf86cd799439099',
      email: 'student@inklusteam.uz',
      roles: [Role.Student],
    });

    expect(result).toMatchObject({
      _id: courseId,
      modules: [
        expect.objectContaining({
          title: 'Topic 1',
          lessons: [expect.objectContaining({ title: 'Lesson 1' })],
        }),
      ],
    });
  });
});
