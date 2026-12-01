import { createHash, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuditService } from '../audit/audit.service';
import { CoursesService } from '../courses/courses.service';
import { TestsService } from '../tests/tests.service';
import { AiSafetyService } from './ai-safety.service';
import { CreateAiCourseDto } from './dto/create-ai-course.dto';
import { CreateChatDto } from './dto/create-chat.dto';
import { GenerateAiTestDto } from './dto/generate-ai-test.dto';
import { GenerateCoursePlanDto } from './dto/generate-course-plan.dto';
import { GenerateCourseTopicContentDto } from './dto/generate-course-topic-content.dto';
import { SendChatMessageDto } from './dto/send-chat-message.dto';
import { StudentChatDto } from './dto/student-chat.dto';
import { TeacherGenerateDto, TeacherGenerationType } from './dto/teacher-generate.dto';
import { AiProviderService } from './ai-provider.service';
import { AiDailyUsageService } from './ai-daily-usage.service';
import { AiGenerateInput } from './ai-provider.types';
import {
  coursePlanOutput,
  courseTopicOutput,
  normalizeTest,
  scenarioOutput,
  StructuredOutput,
  teacherTestOutput,
  validateSavedTopics,
} from './ai-structured-output';
import { PromptTemplatesService } from './prompt-templates.service';
import { AiChat, AiChatContextType, AiChatDocument } from './schemas/ai-chat.schema';
import { AiMessage, AiMessageDocument, AiMessageRole } from './schemas/ai-message.schema';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @InjectModel(AiChat.name)
    private readonly aiChatModel: Model<AiChatDocument>,
    @InjectModel(AiMessage.name)
    private readonly aiMessageModel: Model<AiMessageDocument>,
    private readonly promptTemplatesService: PromptTemplatesService,
    private readonly aiSafetyService: AiSafetyService,
    private readonly aiProviderService: AiProviderService,
    private readonly auditService: AuditService,
    private readonly coursesService: CoursesService,
    private readonly testsService: TestsService,
    private readonly dailyUsage: AiDailyUsageService,
  ) {}

  private async getOwnedChat(chatId: string, userId: string): Promise<AiChatDocument> {
    const chat = await this.aiChatModel.findById(chatId);

    if (!chat || chat.deletedAt) {
      throw new NotFoundException('AI chat not found');
    }

    if (chat.userId.toString() !== userId) {
      throw new ForbiddenException('You cannot access this AI chat');
    }

    return chat;
  }

  private resolveChatContext(
    actor: AuthenticatedUser,
    requested?: AiChatContextType,
  ): AiChatContextType {
    if (actor.roles.includes(Role.Student)) {
      return AiChatContextType.StudentAssistant;
    }

    return requested ?? AiChatContextType.TeacherHelper;
  }

  private buildSlug(value: string): string {
    const normalized = value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    return normalized || 'ai-course';
  }

  private async generateStructured<T>(
    input: Omit<AiGenerateInput, 'schema'>,
    output: StructuredOutput<T>,
  ) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await this.aiProviderService.generateText({
        ...input,
        operation: output.schema.name,
        schema: output.schema,
        message:
          attempt === 0
            ? input.message
            : `Oldingi javob talab qilingan maydon, miqdor yoki takrorlanmaslik shartiga mos kelmadi. Topshiriqni to‘liq qayta bajaring.\n${input.message}`,
      });
      try {
        return { value: output.validate(JSON.parse(result.text)), result };
      } catch (error) {
        const category = error instanceof SyntaxError ? 'invalid_json' : 'schema_validation';
        this.logger.warn(
          `operation=${output.schema.name} model=${result.model} category=${category} attempt=${attempt + 1}`,
        );
      }
    }
    throw new ServiceUnavailableException(
      'AI javobi talab qilingan shaklga mos kelmadi. Qayta urining.',
    );
  }

  getSettingsOverview() {
    return this.aiProviderService.getSettingsOverview();
  }

  getHealth() {
    const settings = this.aiProviderService.getSettingsOverview();

    return {
      provider: settings.activeProvider ?? settings.provider,
      model: settings.model,
      configured: settings.configured,
    };
  }

  async testSettings(prompt?: string) {
    if (prompt?.trim()) this.aiSafetyService.validatePrompt(prompt);
    return this.aiProviderService.testConnection(prompt);
  }

  async createChat(actor: AuthenticatedUser, dto: CreateChatDto) {
    return this.aiChatModel.create({
      userId: new Types.ObjectId(actor.sub),
      title: dto.title ?? 'Yangi AI yordamchi suhbati',
      contextType: this.resolveChatContext(actor, dto.contextType),
      subject: dto.subject,
      lastMessageAt: new Date(),
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });
  }

  async listChats(actor: AuthenticatedUser) {
    return this.aiChatModel
      .find({ userId: actor.sub, deletedAt: null })
      .sort({ lastMessageAt: -1 })
      .lean();
  }

  async getMessages(chatId: string, actor: AuthenticatedUser) {
    await this.getOwnedChat(chatId, actor.sub);
    return this.aiMessageModel
      .find({ chatId, deletedAt: null })
      .sort({ createdAt: 1, _id: 1 })
      .lean();
  }

  getStudentUsage(actor: AuthenticatedUser) {
    return this.dailyUsage.getUsage(actor.sub);
  }

  async sendMessage(
    chatId: string,
    actor: AuthenticatedUser,
    dto: SendChatMessageDto,
    signal?: AbortSignal,
  ) {
    const chat = await this.getOwnedChat(chatId, actor.sub);
    return this.respond(actor, dto.message, () => Promise.resolve(chat), signal);
  }

  private async respond(
    actor: AuthenticatedUser,
    message: string,
    loadChat: () => Promise<AiChatDocument>,
    signal?: AbortSignal,
  ) {
    this.aiSafetyService.validatePrompt(message);
    const student =
      actor.roles.includes(Role.Student) &&
      !actor.roles.some((role) => role === Role.Teacher || role === Role.Admin);
    const reservation = student ? await this.dailyUsage.reserve(actor.sub) : undefined;
    const assistantId = reservation?.id ?? new Types.ObjectId();
    const userMessageId = new Types.ObjectId();
    let savingPair = false;
    let pairSaved = false;
    try {
      const chat = await loadChat();
      const historyDocs = await this.aiMessageModel
        .find({
          chatId: chat._id,
          deletedAt: null,
          role: { $in: [AiMessageRole.User, AiMessageRole.Assistant] },
        })
        .select('role content')
        .sort({ createdAt: -1, _id: -1 })
        .limit(20)
        .lean();
      const history: AiGenerateInput['history'] = [];
      let availableCharacters = 24_000;
      for (const item of historyDocs) {
        if (availableCharacters <= 0) break;
        const content = item.content.slice(0, Math.min(4000, availableCharacters));
        availableCharacters -= content.length;
        history.push({
          role: item.role === AiMessageRole.Assistant ? 'assistant' : 'user',
          content,
        });
      }
      const aiResult = await this.aiProviderService.generateText({
        systemInstruction: this.promptTemplatesService.buildChatSystemPrompt(chat.contextType),
        history: history.reverse(),
        message,
        operation: 'chat',
        maxTokens: 3000,
        signal,
      });

      if (reservation) await this.dailyUsage.renewForPersistence(reservation);
      const userId = new Types.ObjectId(actor.sub);
      const savedAt = new Date();
      const metadata = {
        chatId: chat._id,
        userId,
        createdBy: userId,
        updatedBy: userId,
        moderationStatus: 'approved',
      };
      savingPair = true;
      const [userMessage, assistantMessage] = await this.aiMessageModel.insertMany([
        {
          ...metadata,
          _id: userMessageId,
          role: AiMessageRole.User,
          content: message,
          createdAt: savedAt,
        },
        {
          ...metadata,
          _id: assistantId,
          role: AiMessageRole.Assistant,
          content: aiResult.text,
          createdAt: new Date(savedAt.getTime() + 1),
          promptTemplate: chat.contextType,
          provider: 'openai',
          model: aiResult.model,
          promptTokens: aiResult.usage.promptTokens,
          candidateTokens: aiResult.usage.candidateTokens,
          totalTokens: aiResult.usage.totalTokens,
        },
      ]);
      pairSaved = true;
      if (reservation) await this.dailyUsage.complete(reservation);

      try {
        await this.aiChatModel.updateOne(
          { _id: chat._id, title: 'Yangi AI yordamchi suhbati' },
          { $set: { title: message.slice(0, 80) } },
        );
        await this.aiChatModel.updateOne(
          { _id: chat._id },
          { $max: { lastMessageAt: savedAt }, $set: { updatedBy: userId } },
        );
      } catch {
        this.logger.warn('operation=chat category=chat_metadata_update');
      }
      await this.auditService.log({
        actorId: actor.sub,
        action: 'ai.chat.message',
        entity: AiChat.name,
        entityId: chat.id,
        metadata: { totalTokens: aiResult.usage.totalTokens },
      });

      return { chatId: chat.id, userMessage, assistantMessage };
    } catch (error) {
      if (!pairSaved) {
        try {
          const persisted = savingPair && (await this.aiMessageModel.exists({ _id: assistantId }));
          if (persisted) {
            if (reservation) await this.dailyUsage.complete(reservation);
          } else {
            if (savingPair) await this.aiMessageModel.deleteOne({ _id: userMessageId });
            if (reservation) await this.dailyUsage.release(reservation);
          }
        } catch {
          this.logger.warn('operation=chat category=reservation_cleanup');
        }
      }
      throw error;
    }
  }

  async chat(actor: AuthenticatedUser, dto: StudentChatDto, signal?: AbortSignal) {
    const chatId = dto.chatId;
    const existing = chatId ? await this.getOwnedChat(chatId, actor.sub) : undefined;
    const result = await this.respond(
      actor,
      dto.message,
      () =>
        existing
          ? Promise.resolve(existing)
          : this.createChat(actor, {
              title: dto.title,
              contextType: this.resolveChatContext(actor),
              subject: dto.subject,
            }),
      signal,
    );
    return {
      chatId: result.chatId,
      reply: result.assistantMessage.content,
      usage: {
        promptTokens: result.assistantMessage.promptTokens,
        candidateTokens: result.assistantMessage.candidateTokens,
        totalTokens: result.assistantMessage.totalTokens,
      },
      messageIds: {
        user: result.userMessage.id,
        assistant: result.assistantMessage.id,
      },
    };
  }

  async teacherGenerate(actor: AuthenticatedUser, dto: TeacherGenerateDto) {
    this.aiSafetyService.validatePrompt(dto.sourceText);
    const requirements = [dto.title, dto.language, dto.difficultyLevel, dto.additionalInstructions]
      .filter(Boolean)
      .join('\n');
    if (requirements) this.aiSafetyService.validatePrompt(requirements);

    if (dto.courseId) {
      await this.coursesService.assertTeacherCourseAccess(dto.courseId, actor);
    }

    const chat =
      dto.chatId !== undefined
        ? await this.getOwnedChat(dto.chatId, actor.sub)
        : await this.createChat(actor, {
            title: dto.title ?? 'Teacher AI helper',
            contextType: AiChatContextType.TeacherHelper,
            subject: dto.type,
          });

    const request: AiGenerateInput = {
      systemInstruction: this.promptTemplatesService.buildTeacherGenerationPrompt(dto),
      history: [],
      message: [
        dto.title ? `Sarlavha: ${dto.title}` : '',
        dto.language ? `Til: ${dto.language}` : '',
        dto.difficultyLevel ? `Murakkablik: ${dto.difficultyLevel}` : '',
        dto.sourceText,
        dto.additionalInstructions ? `Qo‘shimcha talab: ${dto.additionalInstructions}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      operation: `teacher.${dto.type}`,
      maxTokens: dto.type === TeacherGenerationType.LessonContent ? 6500 : 3000,
    };
    const aiResult = await this.generateTeacherOutput(dto, request);

    const userMessage = await this.aiMessageModel.create({
      chatId: new Types.ObjectId(chat.id),
      userId: new Types.ObjectId(actor.sub),
      role: AiMessageRole.User,
      content: dto.sourceText,
      promptTemplate: dto.type,
      moderationStatus: 'approved',
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    const assistantMessage = await this.aiMessageModel.create({
      chatId: new Types.ObjectId(chat.id),
      userId: new Types.ObjectId(actor.sub),
      role: AiMessageRole.Assistant,
      content: aiResult.text,
      promptTemplate: dto.type,
      provider: 'openai',
      model: aiResult.model,
      promptTokens: aiResult.usage.promptTokens,
      candidateTokens: aiResult.usage.candidateTokens,
      totalTokens: aiResult.usage.totalTokens,
      moderationStatus: 'approved',
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    chat.lastMessageAt = new Date();
    chat.updatedBy = new Types.ObjectId(actor.sub);
    await chat.save();

    await this.auditService.log({
      actorId: actor.sub,
      action: 'ai.teacher.generate',
      entity: AiChat.name,
      entityId: chat.id,
      metadata: {
        type: dto.type,
        totalTokens: aiResult.usage.totalTokens,
      },
    });

    return {
      chatId: chat.id,
      promptType: dto.type,
      output: aiResult.text,
      usage: aiResult.usage,
      userMessageId: userMessage.id,
      assistantMessageId: assistantMessage.id,
    };
  }

  private async generateTeacherOutput(dto: TeacherGenerateDto, request: AiGenerateInput) {
    if (dto.type === TeacherGenerationType.Quiz) {
      const count = dto.questionCount ?? 5;
      const { result, value } = await this.generateStructured(
        {
          ...request,
          maxTokens: 1800 + count * 420,
        },
        teacherTestOutput(count),
      );
      const test = normalizeTest(value.test);
      const questions = test.questions.map((question, index) =>
        [
          `${index + 1}. ${question.prompt}`,
          ...question.options.map((option) => `${option.key}) ${option.text}`),
          `To‘g‘ri javob: ${question.correctOption}`,
          question.explanation,
        ]
          .filter(Boolean)
          .join('\n'),
      );
      return {
        ...result,
        text: [test.title, test.description, ...questions].filter(Boolean).join('\n\n'),
      };
    }

    if (dto.type === TeacherGenerationType.ScenarioDraft) {
      const { result, value } = await this.generateStructured(request, scenarioOutput);
      return {
        ...result,
        text: [
          value.setup,
          'Bosqichlar',
          ...value.steps.map((step, index) => `${index + 1}. ${step}`),
          'Tavsiyalar',
          ...value.recommendations.map((item) => `- ${item}`),
        ].join('\n'),
      };
    }

    return this.aiProviderService.generateText(request);
  }

  async generateTeacherContent(actor: AuthenticatedUser, dto: Omit<TeacherGenerateDto, 'type'>) {
    return this.teacherGenerate(actor, {
      ...dto,
      type: TeacherGenerationType.LessonContent,
    });
  }

  async generateTeacherSummary(actor: AuthenticatedUser, dto: Omit<TeacherGenerateDto, 'type'>) {
    return this.teacherGenerate(actor, {
      ...dto,
      type: TeacherGenerationType.LessonSummary,
    });
  }

  async generateTeacherQuiz(actor: AuthenticatedUser, dto: Omit<TeacherGenerateDto, 'type'>) {
    return this.teacherGenerate(actor, {
      ...dto,
      type: TeacherGenerationType.Quiz,
    });
  }

  async generateTeacherScenario(actor: AuthenticatedUser, dto: Omit<TeacherGenerateDto, 'type'>) {
    return this.teacherGenerate(actor, {
      ...dto,
      type: TeacherGenerationType.ScenarioDraft,
    });
  }

  async generateTeacherCoursePlan(actor: AuthenticatedUser, dto: GenerateCoursePlanDto) {
    this.aiSafetyService.validatePrompt(
      [dto.courseTitle, dto.subject, dto.topics?.join('\n'), dto.difficultyLevel]
        .filter(Boolean)
        .join('\n'),
    );

    const { value: payload } = await this.generateStructured(
      {
        systemInstruction: this.promptTemplatesService.buildTeacherCoursePlanPrompt(dto),
        history: [],
        message: JSON.stringify({
          courseTitle: dto.courseTitle,
          subject: dto.subject,
          topics: dto.topics,
          difficultyLevel: dto.difficultyLevel,
        }),
        maxTokens: 1800 + dto.lessonCount * 200,
      },
      coursePlanOutput(dto.lessonCount),
    );
    const { topics } = payload;

    await this.auditService.log({
      actorId: actor.sub,
      action: 'ai.course.plan',
      entity: AiChat.name,
      metadata: {
        topicCount: topics.length,
        includeTest: dto.includeTest ?? false,
      },
    });

    return {
      courseTitle: payload.courseTitle,
      subject: payload.subject ?? dto.subject?.trim() ?? '',
      difficultyLevel: payload.difficultyLevel ?? dto.difficultyLevel?.trim() ?? '',
      topics,
    };
  }

  async generateTeacherCourseTopicContent(
    actor: AuthenticatedUser,
    dto: GenerateCourseTopicContentDto,
  ) {
    this.aiSafetyService.validatePrompt(
      [
        dto.courseTitle,
        dto.subject,
        dto.topic.title,
        dto.topic.description,
        dto.topic.keyConcepts?.join('\n'),
        dto.difficultyLevel,
      ]
        .filter(Boolean)
        .join('\n'),
    );

    const questionCount = dto.questionCount ?? 5;
    const { value } = await this.generateStructured(
      {
        systemInstruction: this.promptTemplatesService.buildTeacherCourseTopicContentPrompt(dto),
        history: [],
        message: JSON.stringify({
          courseTitle: dto.courseTitle,
          subject: dto.subject,
          lessonCount: dto.lessonCount,
          topic: dto.topic,
          difficultyLevel: dto.difficultyLevel,
        }),
        maxTokens: 5000 + (dto.includeTest ? questionCount * 420 : 0),
      },
      courseTopicOutput(Boolean(dto.includeTest), questionCount),
    );
    const topic = {
      ...value.topic,
      test: value.topic.test ? normalizeTest(value.topic.test) : null,
    };
    const warnings: string[] = [];

    await this.auditService.log({
      actorId: actor.sub,
      action: 'ai.course.topic.generated',
      entity: AiChat.name,
      metadata: {
        topicTitle: topic.title,
        includeTest: dto.includeTest ?? false,
        warningCount: warnings.length,
      },
    });

    return {
      topic: {
        ...topic,
        warnings,
      },
      warnings,
    };
  }

  async generateTeacherTest(actor: AuthenticatedUser, dto: GenerateAiTestDto) {
    await this.coursesService.assertTeacherCourseAccess(dto.courseId, actor);

    this.aiSafetyService.validatePrompt(
      [dto.title, dto.description, dto.sourceText, dto.difficultyLevel].filter(Boolean).join('\n'),
    );
    const { value, result } = await this.generateStructured(
      {
        systemInstruction: this.promptTemplatesService.buildTeacherTestPrompt(dto),
        history: [],
        message: JSON.stringify({
          title: dto.title,
          description: dto.description,
          sourceText: dto.sourceText,
          difficultyLevel: dto.difficultyLevel,
        }),
        maxTokens: 1800 + dto.questionCount * 420,
      },
      teacherTestOutput(dto.questionCount),
    );

    await this.auditService.log({
      actorId: actor.sub,
      action: 'ai.test.generated',
      entity: AiChat.name,
      metadata: { questionCount: dto.questionCount, totalTokens: result.usage.totalTokens },
    });
    return normalizeTest(value.test);
  }

  async createTeacherCourse(actor: AuthenticatedUser, dto: CreateAiCourseDto) {
    this.aiSafetyService.validatePrompt(
      [
        dto.courseTitle,
        dto.subject,
        dto.selectedTopics.map((topic) => topic.title).join('\n'),
        dto.difficultyLevel,
      ]
        .filter(Boolean)
        .join('\n'),
    );

    let generatedTopics: ReturnType<typeof validateSavedTopics>;
    try {
      generatedTopics = validateSavedTopics(
        dto.selectedTopics,
        Boolean(dto.includeTest),
        dto.questionCount ?? 5,
      );
    } catch {
      throw new BadRequestException('Mavzu matni, uyga vazifa yoki test savollarini tekshiring.');
    }
    const warnings = generatedTopics.flatMap((topic) => topic.warnings ?? []);
    const createdTestsCount = generatedTopics.filter((topic) => topic.test).length;
    const buildKey = `${actor.sub}:${dto.requestId ?? randomUUID()}`;
    const idFor = (part: string) =>
      new Types.ObjectId(
        createHash('sha256').update(`${buildKey}:${part}`).digest('hex').slice(0, 24),
      );
    const courseId = idFor('course').toString();
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify(
          {
            title: dto.courseTitle,
            subject: dto.subject,
            difficultyLevel: dto.difficultyLevel,
            includeTest: Boolean(dto.includeTest),
            questionCount: dto.includeTest ? (dto.questionCount ?? 5) : null,
            topics: generatedTopics,
          },
          (_key, value) =>
            value && typeof value === 'object' && !Array.isArray(value)
              ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
              : value,
        ),
      )
      .digest('hex');

    try {
      await this.coursesService.createCourse(
        {
          title: dto.courseTitle,
          slug: `${this.buildSlug(dto.courseTitle).slice(0, 115)}-${courseId}`,
          description: `${dto.courseTitle} uchun AI yordamida tayyorlangan kurs to‘plami.`,
          tags: [dto.subject, dto.difficultyLevel].filter(Boolean) as string[],
          difficultyLevel: dto.difficultyLevel,
          estimatedDurationMinutes: generatedTopics.length * 45,
          locale: 'uz',
          aiGenerated: true,
        },
        actor,
        { id: idFor('course'), fingerprint },
      );

      const course = await this.coursesService.getAiBuildCourse(courseId, actor, fingerprint);
      if (course.deletedAt) {
        for (const [index, topic] of generatedTopics.entries()) {
          const order = index + 1;
          const module = await this.coursesService.createModule(
            {
              courseId,
              title: topic.title,
              description: topic.description,
              content: topic.keyConcepts.length
                ? `Asosiy tushunchalar: ${topic.keyConcepts.join(', ')}`
                : topic.description,
              order,
              estimatedDurationMinutes: 45,
              aiGenerated: true,
            },
            actor,
            { id: idFor(`module-${order}`) },
          );

          await this.coursesService.createLesson(
            {
              courseId,
              moduleId: module.id,
              title: topic.title,
              description: topic.description,
              content: topic.content,
              homework: topic.homework,
              order: 1,
              tags: topic.keyConcepts,
              difficultyLevel: dto.difficultyLevel,
              estimatedDurationMinutes: 45,
              aiGenerated: true,
            },
            actor,
            { id: idFor(`lesson-${order}`) },
          );

          if (topic.test) {
            await this.testsService.create(
              {
                ...topic.test,
                courseId,
                moduleId: module.id,
                durationMinutes: Math.max(10, (dto.questionCount ?? 5) * 3),
                attemptsLimit: 1,
                showCorrectAnswers: false,
                shuffleQuestions: true,
                shuffleOptions: true,
                isPublished: true,
                aiGenerated: true,
              },
              actor,
              { id: idFor(`test-${order}`) },
            );
          }
        }

        await this.testsService.finishAiTests(courseId, actor);
        if (await this.coursesService.finishAiBuild(courseId, actor)) {
          await this.auditService.log({
            actorId: actor.sub,
            action: 'ai.course.created',
            entity: 'Course',
            entityId: courseId,
            metadata: {
              topicCount: generatedTopics.length,
              createdTests: createdTestsCount,
              warningCount: warnings.length,
            },
          });
        }
      }

      return {
        courseId,
        createdTopicsCount: generatedTopics.length,
        createdTestsCount,
        warnings,
        course: await this.coursesService.getCourseById(courseId, actor),
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.warn('operation=course_save category=persistence_failure');
      throw new ServiceUnavailableException(
        'AI kursini saqlab bo‘lmadi. Qoralamani saqlashni qayta sinab ko‘ring.',
      );
    }
  }
}
