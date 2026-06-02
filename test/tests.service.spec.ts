import { Role } from '../src/common/enums/role.enum';
import { TestsService } from '../src/modules/tests/tests.service';
import { TestAttemptStatus } from '../src/modules/tests/schemas/test-attempt.schema';

describe('TestsService', () => {
  const studentId = '507f1f77bcf86cd799439021';
  const courseId = '507f1f77bcf86cd799439022';
  const testId = '507f1f77bcf86cd799439023';
  const questionAId = '507f1f77bcf86cd799439024';
  const questionBId = '507f1f77bcf86cd799439025';
  const attemptId = '507f1f77bcf86cd799439026';

  it('auto-finalizes an expired attempt when the student saves the last answer', async () => {
    const save = jest.fn().mockResolvedValue(undefined);
    const attempt = {
      id: attemptId,
      testId: { toString: () => testId },
      studentId: { toString: () => studentId },
      status: TestAttemptStatus.InProgress,
      startedAt: new Date(Date.now() - 15 * 60_000),
      expiresAt: new Date(Date.now() - 1_000),
      answers: [],
      save,
    };
    const test = {
      id: testId,
      questions: [
        { _id: questionAId, correctOption: 'A' },
        { _id: questionBId, correctOption: 'B' },
      ],
    };

    const service = new TestsService(
      {
        findById: jest.fn().mockResolvedValue(test),
      } as any,
      {
        findById: jest.fn().mockResolvedValue(attempt),
      } as any,
      {} as any,
      {} as any,
      { log: jest.fn() } as any,
    );

    const result = await service.saveAnswer(
      attemptId,
      {
        questionId: questionAId,
        selectedOption: 'A',
      },
      {
        sub: studentId,
        email: 'student@inklusteam.uz',
        roles: [Role.Student],
      },
    );

    expect(result).toBeDefined();
    expect(result!.status).toBe(TestAttemptStatus.Completed);
    expect(result!.answers).toHaveLength(1);
    expect(result!.correctAnswersCount).toBe(1);
    expect(result!.totalQuestions).toBe(2);
    expect(result!.score).toBe(50);
    expect(save).toHaveBeenCalled();
  });

  it('marks a completed single-attempt test as exhausted for the student list', async () => {
    const test = {
      _id: testId,
      id: testId,
      courseId,
      attemptsLimit: 1,
      title: 'Mavzu testi',
      description: '',
      durationMinutes: 20,
      showCorrectAnswers: false,
      shuffleQuestions: false,
      shuffleOptions: false,
      isPublished: true,
      aiGenerated: true,
      questions: [],
      toObject() {
        return {
          _id: testId,
          id: testId,
          courseId,
          attemptsLimit: 1,
          title: 'Mavzu testi',
          description: '',
          durationMinutes: 20,
          showCorrectAnswers: false,
          shuffleQuestions: false,
          shuffleOptions: false,
          isPublished: true,
          aiGenerated: true,
          questions: [],
        };
      },
    };
    const completedAttempt = {
      id: attemptId,
      testId: { toString: () => testId },
      studentId: { toString: () => studentId },
      status: TestAttemptStatus.Completed,
      startedAt: new Date(Date.now() - 10 * 60_000),
      expiresAt: new Date(Date.now() + 10 * 60_000),
      answers: [],
    };

    const service = new TestsService(
      {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockResolvedValue([test]),
        }),
      } as any,
      {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockResolvedValue([completedAttempt]),
        }),
      } as any,
      {} as any,
      {
        getStudentAssignedCourseIds: jest.fn().mockResolvedValue([courseId]),
      } as any,
      { log: jest.fn() } as any,
    );

    const result = await service.list(
      {
        sub: studentId,
        email: 'student@inklusteam.uz',
        roles: [Role.Student],
      },
      courseId,
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: testId,
      studentState: {
        attemptsUsed: 1,
        attemptsRemaining: 0,
        canStart: false,
        canRetake: false,
        hasActiveAttempt: false,
      },
    });
  });
});
