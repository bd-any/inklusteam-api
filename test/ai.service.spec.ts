import { Types } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { Role } from '../src/common/enums/role.enum';
import { AiService } from '../src/modules/ai/ai.service';
import { AiSafetyService } from '../src/modules/ai/ai-safety.service';
import { PromptTemplatesService } from '../src/modules/ai/prompt-templates.service';
import { TeacherGenerationType } from '../src/modules/ai/dto/teacher-generate.dto';
import { AiChatContextType } from '../src/modules/ai/schemas/ai-chat.schema';

const student = {
  sub: '507f1f77bcf86cd799439011',
  email: 'student@example.com',
  roles: [Role.Student],
};
const teacher = {
  sub: '507f1f77bcf86cd799439012',
  email: 'teacher@example.com',
  roles: [Role.Teacher],
};
const chatId = '507f1f77bcf86cd799439013';
const courseId = '507f1f77bcf86cd799439014';
const test = {
  title: 'Fizika testi',
  description: null,
  questions: [
    {
      prompt: 'Kuchning SI birligi nima?',
      options: ['D', 'C', 'B', 'A'].map((key, index) => ({
        key,
        text: ['Nyuton', 'Vatt', 'Joul', 'Paskal'][index],
      })),
      correctOption: 'D',
      explanation: 'Kuch nyuton bilan o‘lchanadi.',
    },
  ],
};
const topic = { title: 'Kuch', description: 'Nyuton qonunlari', keyConcepts: ['Kuch', 'Massa'] };

function setup(actor = student) {
  const chat = {
    id: chatId,
    _id: chatId,
    userId: new Types.ObjectId(actor.sub),
    contextType: AiChatContextType.StudentAssistant,
    save: jest.fn(),
  };
  const chats = {
    create: jest.fn().mockResolvedValue(chat),
    findById: jest.fn().mockResolvedValue(chat),
    updateOne: jest.fn(),
  };
  const lean = jest.fn().mockResolvedValue([
    { role: 'assistant', content: 'So‘nggi javob' },
    { role: 'user', content: 'Oldingi savol' },
  ]);
  const limit = jest.fn().mockReturnValue({ lean });
  const sort = jest.fn().mockReturnValue({ limit });
  const messages = {
    find: jest.fn().mockReturnValue({ select: jest.fn().mockReturnValue({ sort }) }),
    insertMany: jest.fn(async (pair: Array<Record<string, unknown>>) =>
      pair.map((entry) => ({ ...entry, id: entry._id })),
    ),
    create: jest.fn().mockResolvedValue({ id: 'message' }),
    exists: jest.fn().mockResolvedValue(null),
    deleteOne: jest.fn(),
  };
  const complete = {
    model: 'gpt-6-luna',
    usage: { promptTokens: 10, candidateTokens: 20, totalTokens: 30 },
  };
  const provider = {
    generateText: jest.fn().mockResolvedValue({ text: 'Tortishish kuchi', ...complete }),
  };
  const reply = (value: unknown) => ({ ...complete, text: JSON.stringify(value) });
  const quota = {
    reserve: jest.fn().mockResolvedValue({ id: new Types.ObjectId() }),
    release: jest.fn(),
    complete: jest.fn(),
    renewForPersistence: jest.fn(),
  };
  const courses = {
    assertTeacherCourseAccess: jest.fn(),
    createCourse: jest.fn(),
    getAiBuildCourse: jest.fn().mockResolvedValue({ deletedAt: new Date(1) }),
    createModule: jest.fn().mockResolvedValue({ id: courseId }),
    createLesson: jest.fn(),
    finishAiBuild: jest.fn().mockResolvedValue(true),
    getCourseById: jest.fn().mockResolvedValue({ id: courseId }),
  };
  const tests = { create: jest.fn(), finishAiTests: jest.fn() };
  const audit = { log: jest.fn() };
  const service = new AiService(
    chats as never,
    messages as never,
    new PromptTemplatesService(),
    new AiSafetyService(),
    provider as never,
    audit as never,
    courses as never,
    tests as never,
    quota as never,
  );
  return { service, chats, messages, provider, quota, sort, limit, reply, courses, tests };
}

describe('AiService', () => {
  it('delegates direct chat once and sends recent context in chronological order', async () => {
    const { service, provider, quota, sort, limit, messages } = setup();
    const result = await service.chat(student, { message: 'Kuchni tushuntiring.' });
    expect(result).toMatchObject({ chatId, reply: 'Tortishish kuchi' });
    expect(quota.reserve).toHaveBeenCalledTimes(1);
    expect(quota.complete).toHaveBeenCalledTimes(1);
    expect(sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
    expect(limit).toHaveBeenCalledWith(20);
    expect(provider.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        history: [
          { role: 'user', content: 'Oldingi savol' },
          { role: 'assistant', content: 'So‘nggi javob' },
        ],
      }),
    );
    expect(messages.insertMany).toHaveBeenCalledTimes(1);
  });

  it('rejects cross-user access before generation and quota use', async () => {
    const { service, quota, provider } = setup(teacher);
    await expect(service.sendMessage(chatId, student, { message: 'Fizika' })).rejects.toMatchObject(
      { status: 403 },
    );
    expect(provider.generateText).not.toHaveBeenCalled();
    expect(quota.reserve).not.toHaveBeenCalled();
  });

  it('releases a reservation on provider failure and keeps the chat history intact', async () => {
    const { service, quota, provider, messages } = setup();
    provider.generateText.mockRejectedValueOnce(new Error('provider down'));
    await expect(service.sendMessage(chatId, student, { message: 'Fizika' })).rejects.toThrow(
      'provider down',
    );
    expect(quota.release).toHaveBeenCalledTimes(1);
    expect(quota.complete).not.toHaveBeenCalled();
    expect(messages.insertMany).not.toHaveBeenCalled();
  });

  it.each([Role.Teacher, Role.Admin])(
    'exempts a %s even when the account has both roles',
    async (role) => {
      const { service, quota } = setup(teacher);
      await service.sendMessage(
        chatId,
        { ...teacher, roles: [Role.Student, role] },
        { message: 'Fizika' },
      );
      expect(quota.reserve).not.toHaveBeenCalled();
    },
  );

  it('corrects an invalid course plan and generates one complete topic with its test', async () => {
    const { service, provider, reply } = setup(teacher);
    const plan = { courseTitle: 'Mexanika', lessonCount: 1 };
    provider.generateText
      .mockResolvedValueOnce(reply({ topics: [] }))
      .mockResolvedValueOnce(reply({ ...plan, lessonCount: undefined, topics: [topic] }))
      .mockResolvedValueOnce(
        reply({ topic: { ...topic, content: 'F = ma', homework: 'Kuchni hisoblang.', test } }),
      );
    await expect(service.generateTeacherCoursePlan(teacher, plan)).resolves.toMatchObject({
      topics: [topic],
    });
    const result = await service.generateTeacherCourseTopicContent(teacher, {
      ...plan,
      topic,
      includeTest: true,
      questionCount: 1,
    });
    expect(result.topic).toMatchObject({
      content: 'F = ma',
      test: { questions: [{ correctOption: 'D' }] },
    });
    expect(result.topic.test?.questions[0].options.map(({ key }) => key)).toEqual([
      'A',
      'B',
      'C',
      'D',
    ]);
    expect(provider.generateText).toHaveBeenCalledTimes(3);
  });

  it('rejects repeated questions and returns no partial test', async () => {
    const { service, provider, reply } = setup(teacher);
    provider.generateText.mockResolvedValue(
      reply({ test: { ...test, questions: [...test.questions, ...test.questions] } }),
    );
    await expect(
      service.generateTeacherTest(teacher, {
        courseId,
        title: 'Fizika testi',
        sourceText: 'Nyutonning ikkinchi qonunini tushuntiring.',
        questionCount: 2,
      }),
    ).rejects.toMatchObject({ status: 503 });
    expect(provider.generateText).toHaveBeenCalledTimes(2);
  });

  it('uses structured output for quiz and scenario while preserving text in the endpoint response', async () => {
    const { service, provider, reply } = setup(teacher);
    provider.generateText
      .mockResolvedValueOnce(reply({ test }))
      .mockResolvedValueOnce(
        reply({
          setup: 'Vaziyat',
          steps: ['Tajribani boshlang'],
          recommendations: ['Natijani tahlil qiling'],
        }),
      );
    const base = { sourceText: 'Kuch va massa' };
    await expect(
      service.generateTeacherQuiz(teacher, { ...base, questionCount: 1 }),
    ).resolves.toMatchObject({
      promptType: TeacherGenerationType.Quiz,
      output: expect.stringContaining('To‘g‘ri javob: D'),
    });
    await expect(service.generateTeacherScenario(teacher, base)).resolves.toMatchObject({
      promptType: TeacherGenerationType.ScenarioDraft,
      output: expect.stringContaining('Tajribani boshlang'),
    });
  });

  it('resumes saving after a test write fails using the same record identifiers', async () => {
    const { service, courses, tests } = setup(teacher);
    tests.create.mockRejectedValueOnce(new Error('interrupted test write'));
    const draft = {
      requestId: randomUUID(),
      courseTitle: 'Mexanika',
      lessonCount: 1,
      includeTest: true,
      questionCount: 1,
      selectedTopics: [{ ...topic, content: 'F = ma', homework: 'Kuchni hisoblang.', test }],
    };
    await expect(service.createTeacherCourse(teacher, draft as never)).rejects.toMatchObject({
      status: 503,
    });
    expect(courses.finishAiBuild).not.toHaveBeenCalled();
    await expect(service.createTeacherCourse(teacher, draft as never)).resolves.toMatchObject({
      createdTopicsCount: 1,
      createdTestsCount: 1,
    });
    for (const create of [
      courses.createCourse,
      courses.createModule,
      courses.createLesson,
      tests.create,
    ]) {
      expect(create.mock.calls[0][2].id.toString()).toBe(create.mock.calls[1][2].id.toString());
    }
    expect(courses.finishAiBuild).toHaveBeenCalledTimes(1);
  });
});
