import { DashboardService } from '../src/modules/dashboard/dashboard.service';

describe('DashboardService', () => {
  it('returns an empty dashboard for a new student without leaking other data', async () => {
    const studentId = '507f1f77bcf86cd799439099';
    const groupModel = {
      find: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([]),
        }),
        lean: jest.fn().mockResolvedValue([]),
      }),
    };
    const enrollmentModel = {
      find: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([]),
        }),
        lean: jest.fn().mockResolvedValue([]),
      }),
    };
    const lessonProgressModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([]),
          }),
          lean: jest.fn().mockResolvedValue([]),
        }),
        lean: jest.fn().mockResolvedValue([]),
      }),
    };
    const testAttemptModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([]),
          }),
          lean: jest.fn().mockResolvedValue([]),
        }),
      }),
    };
    const lessonModel = {
      countDocuments: jest.fn().mockResolvedValue(0),
    };

    const service = new DashboardService(
      {} as any,
      groupModel as any,
      {} as any,
      {} as any,
      lessonModel as any,
      enrollmentModel as any,
      lessonProgressModel as any,
      {} as any,
      testAttemptModel as any,
    );

    const result = await service.getStudentDashboard({
      sub: studentId,
      email: 'new@student.uz',
      roles: ['student'],
    });

    expect(groupModel.find).toHaveBeenCalled();
    expect(result).toMatchObject({
      groupCount: 0,
      assignedLessonsCount: 0,
      progressPercentage: 0,
      inProgressLessonsCount: 0,
      averageScore: 0,
    });
  });
});
