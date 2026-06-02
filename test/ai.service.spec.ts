import { AiService } from '../src/modules/ai/ai.service';
import { AiChatContextType } from '../src/modules/ai/schemas/ai-chat.schema';

describe('AiService', () => {
  const studentId = '507f1f77bcf86cd799439011';
  const teacherId = '507f1f77bcf86cd799439012';
  const studentChatId = '507f1f77bcf86cd799439013';
  const teacherChatId = '507f1f77bcf86cd799439014';

  it('handles student AI chat end-to-end', async () => {
    const aiChatModel = {
      create: jest.fn().mockResolvedValue({
        id: studentChatId,
        _id: studentChatId,
        contextType: AiChatContextType.StudentAssistant,
        title: 'Yangi AI suhbat',
        userId: { toString: () => studentId },
        save: jest.fn().mockResolvedValue(undefined),
      }),
      findById: jest.fn().mockResolvedValue({
        id: studentChatId,
        _id: studentChatId,
        contextType: AiChatContextType.StudentAssistant,
        title: 'Yangi AI suhbat',
        userId: { toString: () => studentId },
        save: jest.fn().mockResolvedValue(undefined),
      }),
    };
    const aiMessageModel = {
      create: jest
        .fn()
        .mockResolvedValueOnce({ id: 'user-msg-1' })
        .mockResolvedValueOnce({
          id: 'assistant-msg-1',
          content: 'Salom, yordam beraman.',
          promptTokens: 10,
          candidateTokens: 20,
          totalTokens: 30,
        }),
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([]),
        }),
      }),
    };
    const promptTemplatesService = {
      buildChatSystemPrompt: jest.fn().mockReturnValue('student system prompt'),
    };
    const aiSafetyService = {
      validatePrompt: jest.fn(),
    };
    const aiProviderService = {
      generateText: jest.fn().mockResolvedValue({
        text: 'Salom, yordam beraman.',
        model: 'openai/gpt-oss-120b:free',
        usage: { promptTokens: 10, candidateTokens: 20, totalTokens: 30 },
      }),
    };
    const auditService = {
      log: jest.fn().mockResolvedValue(undefined),
    };

    const service = new AiService(
      aiChatModel as any,
      aiMessageModel as any,
      promptTemplatesService as any,
      aiSafetyService as any,
      aiProviderService as any,
      auditService as any,
      {} as any,
      {} as any,
    );

    const result = await service.chat(
      { sub: studentId, email: 'student@inklusteam.uz', roles: ['student'] },
      { message: 'Kasrlarni tushuntiring' },
    );

    expect(aiProviderService.generateText).toHaveBeenCalled();
    expect(result.reply).toBe('Salom, yordam beraman.');
    expect(result.chatId).toBe(studentChatId);
  });

  it('generates teacher summary, quiz, and scenario outputs through configured AI provider', async () => {
    const chat = {
      id: teacherChatId,
      _id: teacherChatId,
      contextType: AiChatContextType.TeacherHelper,
      title: 'Teacher AI helper',
      userId: { toString: () => teacherId },
      save: jest.fn().mockResolvedValue(undefined),
    };
    const aiChatModel = {
      create: jest.fn().mockResolvedValue(chat),
      findById: jest.fn().mockResolvedValue(chat),
    };
    const aiMessageModel = {
      create: jest
        .fn()
        .mockResolvedValueOnce({ id: 'teacher-user-1' })
        .mockResolvedValueOnce({ id: 'teacher-assistant-1' })
        .mockResolvedValueOnce({ id: 'teacher-user-2' })
        .mockResolvedValueOnce({ id: 'teacher-assistant-2' })
        .mockResolvedValueOnce({ id: 'teacher-user-3' })
        .mockResolvedValueOnce({ id: 'teacher-assistant-3' }),
    };
    const promptTemplatesService = {
      buildTeacherGenerationPrompt: jest.fn().mockReturnValue('teacher system prompt'),
    };
    const aiSafetyService = {
      validatePrompt: jest.fn(),
    };
    const aiProviderService = {
      generateText: jest.fn().mockResolvedValue({
        text: 'Generated content',
        model: 'openai/gpt-oss-120b:free',
        usage: { promptTokens: 12, candidateTokens: 18, totalTokens: 30 },
      }),
    };
    const auditService = {
      log: jest.fn().mockResolvedValue(undefined),
    };

    const service = new AiService(
      aiChatModel as any,
      aiMessageModel as any,
      promptTemplatesService as any,
      aiSafetyService as any,
      aiProviderService as any,
      auditService as any,
      {
        assertTeacherCourseAccess: jest.fn().mockResolvedValue(undefined),
      } as any,
      {} as any,
    );

    const actor = {
      sub: teacherId,
      email: 'teacher@inklusteam.uz',
      roles: ['teacher'],
    };
    const baseDto = { sourceText: 'Matn', title: 'Helper', language: 'uz' };

    const summary = await service.generateTeacherSummary(actor, baseDto);
    const quiz = await service.generateTeacherQuiz(actor, { ...baseDto, questionCount: 5 });
    const scenario = await service.generateTeacherScenario(actor, baseDto);

    expect(summary.promptType).toBe('lesson_summary');
    expect(quiz.promptType).toBe('quiz');
    expect(scenario.promptType).toBe('scenario_draft');
    expect(aiProviderService.generateText).toHaveBeenCalledTimes(3);
  });
});
