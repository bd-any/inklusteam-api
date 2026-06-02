import {
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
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
import { PromptTemplatesService } from './prompt-templates.service';
import { AiChat, AiChatContextType, AiChatDocument } from './schemas/ai-chat.schema';
import { AiMessage, AiMessageDocument, AiMessageRole } from './schemas/ai-message.schema';

interface PlannedTopic {
  title: string;
  description: string;
  keyConcepts: string[];
}

interface GeneratedTopic extends PlannedTopic {
  content: string;
  homework: string;
  warnings?: string[];
  test?: {
    title: string;
    description?: string;
    questions: Array<{
      prompt: string;
      options: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }>;
      correctOption: 'A' | 'B' | 'C' | 'D';
      explanation?: string;
    }>;
  } | null;
}

@Injectable()
export class AiService {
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
  ) {}

  private async getOwnedChat(chatId: string, userId: string): Promise<AiChatDocument> {
    const chat = await this.aiChatModel.findById(chatId);

    if (!chat) {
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

  private normalizeText(value: unknown, fallback: string): string {
    if (typeof value !== 'string') {
      return fallback;
    }

    const trimmed = value.trim();
    return trimmed || fallback;
  }

  private normalizeKeyConcepts(value: unknown): string[] {
    if (!Array.isArray(value)) {
      return [];
    }

    return value
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean)
      .slice(0, 8);
  }

  private extractJsonCandidate(text: string): string {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);

    if (fenced?.[1]) {
      return fenced[1].trim();
    }

    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return text.slice(firstBrace, lastBrace + 1).trim();
    }

    const firstBracket = text.indexOf('[');
    const lastBracket = text.lastIndexOf(']');
    if (firstBracket >= 0 && lastBracket > firstBracket) {
      return text.slice(firstBracket, lastBracket + 1).trim();
    }

    return text.trim();
  }

  private parseJson<T>(text: string): T {
    return JSON.parse(this.extractJsonCandidate(text)) as T;
  }

  private async generateStructuredJson<T>(
    systemInstruction: string,
    message: string,
    failureLabel: string,
    options: {
      timeoutMs?: number;
      maxRetries?: number;
    } = {},
  ): Promise<T> {
    const attempts = [
      {
        systemInstruction,
        message,
      },
      {
        systemInstruction: `${systemInstruction} Faqat JSON qaytaring. Javobni { yoki [ bilan boshlang va JSON bilan yakunlang.`,
        message: `Oldingi javob JSON formatida bo'lmadi. Xuddi shu topshiriqni qayta bajaring.\n${message}`,
      },
    ];

    for (const attempt of attempts) {
      const result = await this.aiProviderService.generateText({
        systemInstruction: attempt.systemInstruction,
        history: [],
        message: attempt.message,
        timeoutMs: options.timeoutMs,
        maxRetries: options.maxRetries,
      });

      try {
        return this.parseJson<T>(result.text);
      } catch (_error) {
        continue;
      }
    }

    throw new ServiceUnavailableException(`${failureLabel} JSON formatida olinmadi`);
  }

  private normalizePlanTopics(raw: unknown, fallbackTopics: string[], lessonCount: number): PlannedTopic[] {
    const requestedItems = Array.isArray(raw) ? raw : [];
    const safeItems = requestedItems
      .map((item, index) => {
        const objectValue =
          item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        const fallbackTitle = fallbackTopics[index] ?? `Mavzu ${index + 1}`;

        return {
          title: this.normalizeText(objectValue.title, fallbackTitle),
          description: this.normalizeText(
            objectValue.description,
            `${fallbackTitle} bo'yicha qisqa kirish va asosiy mazmun.`,
          ),
          keyConcepts: this.normalizeKeyConcepts(objectValue.keyConcepts),
        } satisfies PlannedTopic;
      })
      .filter((item) => item.title);

    if (safeItems.length) {
      return safeItems.slice(0, lessonCount);
    }

    return fallbackTopics.slice(0, lessonCount).map((topicTitle) => ({
      title: topicTitle,
      description: `${topicTitle} bo'yicha qisqa kirish va asosiy mazmun.`,
      keyConcepts: [],
    }));
  }

  private normalizeQuestionOptions(
    value: unknown,
  ): Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }> | null {
    if (Array.isArray(value)) {
      const normalized = value
        .map((item, index) => {
          const objectValue =
            item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
          const key = ['A', 'B', 'C', 'D'][index] as 'A' | 'B' | 'C' | 'D';
          const providedKey =
            typeof objectValue.key === 'string' ? objectValue.key.toUpperCase() : key;

          return {
            key: (['A', 'B', 'C', 'D'].includes(providedKey)
              ? providedKey
              : key) as 'A' | 'B' | 'C' | 'D',
            text: this.normalizeText(objectValue.text, ''),
          };
        })
        .filter((option) => option.text)
        .slice(0, 4);

      if (normalized.length === 4) {
        return normalized.map((option, index) => ({
          key: ['A', 'B', 'C', 'D'][index] as 'A' | 'B' | 'C' | 'D',
          text: option.text,
        }));
      }
    }

    if (value && typeof value === 'object') {
      const objectValue = value as Record<string, unknown>;
      const keys: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
      const normalized = keys.map((key) => ({
        key,
        text: this.normalizeText(objectValue[key], ''),
      }));

      if (normalized.every((option) => option.text)) {
        return normalized;
      }
    }

    return null;
  }

  private normalizeGeneratedTopic(
    raw: unknown,
    selectedTopic: {
      title: string;
      description?: string;
      keyConcepts?: string[];
      warnings?: string[];
    },
    options: {
      includeTest?: boolean;
      questionCount?: number;
    },
  ): GeneratedTopic {
    const objectValue = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const fallbackTitle = selectedTopic.title;
    const testValue =
      objectValue.test && typeof objectValue.test === 'object'
        ? (objectValue.test as Record<string, unknown>)
        : null;
    const rawQuestions = Array.isArray(testValue?.questions) ? testValue.questions : [];
    const normalizedKeyConcepts = this.normalizeKeyConcepts(objectValue.keyConcepts);
    const questions = rawQuestions
      .map((question) => {
        const questionValue =
          question && typeof question === 'object'
            ? (question as Record<string, unknown>)
            : {};
        const optionsValue = this.normalizeQuestionOptions(questionValue.options);
        const correctOption =
          typeof questionValue.correctOption === 'string'
            ? questionValue.correctOption.toUpperCase()
            : '';

        if (!optionsValue || !['A', 'B', 'C', 'D'].includes(correctOption)) {
          return null;
        }

        return {
          prompt: this.normalizeText(questionValue.prompt, ''),
          options: optionsValue,
          correctOption: correctOption as 'A' | 'B' | 'C' | 'D',
          explanation:
            typeof questionValue.explanation === 'string'
              ? questionValue.explanation.trim()
              : undefined,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .filter((item) => item.prompt)
      .slice(0, options.questionCount ?? 5);

    const warnings = [...(selectedTopic.warnings ?? [])];
    if (options.includeTest && !questions.length) {
      warnings.push(`${fallbackTitle} uchun test savollari tayyor bo'lmadi.`);
    }

    return {
      title: this.normalizeText(objectValue.title, fallbackTitle),
      description: this.normalizeText(
        objectValue.description,
        selectedTopic.description?.trim() || `${fallbackTitle} bo'yicha qisqa tavsif.`,
      ),
      keyConcepts: normalizedKeyConcepts.length
        ? normalizedKeyConcepts
        : (selectedTopic.keyConcepts ?? []).slice(0, 8),
      content: this.normalizeText(
        objectValue.content,
        `${fallbackTitle}\n\nBu mavzu uchun AI kontenti keyinroq boyitilishi mumkin.`,
      ),
      homework: this.normalizeText(
        objectValue.homework,
        `${fallbackTitle} bo'yicha 3 ta asosiy fikrni yozib chiqing.`,
      ),
      warnings,
      test:
        options.includeTest && questions.length
          ? {
              title: this.normalizeText(testValue?.title, `${fallbackTitle} testi`),
              description:
                typeof testValue?.description === 'string'
                  ? testValue.description.trim()
                  : `${fallbackTitle} bo'yicha avtomatik test.`,
              questions,
            }
          : null,
    };
  }

  private normalizeGeneratedTest(
    raw: unknown,
    dto: Pick<GenerateAiTestDto, 'title' | 'description' | 'questionCount'>,
  ) {
    const objectValue = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const rawQuestions = Array.isArray(objectValue.questions) ? objectValue.questions : [];
    const questions = rawQuestions
      .map((question) => {
        const questionValue =
          question && typeof question === 'object'
            ? (question as Record<string, unknown>)
            : {};
        const optionsValue = this.normalizeQuestionOptions(questionValue.options);
        const correctOption =
          typeof questionValue.correctOption === 'string'
            ? questionValue.correctOption.toUpperCase()
            : '';

        if (!optionsValue || !['A', 'B', 'C', 'D'].includes(correctOption)) {
          return null;
        }

        return {
          prompt: this.normalizeText(questionValue.prompt, ''),
          options: optionsValue,
          correctOption: correctOption as 'A' | 'B' | 'C' | 'D',
          explanation:
            typeof questionValue.explanation === 'string'
              ? questionValue.explanation.trim()
              : undefined,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .filter((item) => item.prompt)
      .slice(0, dto.questionCount);

    return {
      title: this.normalizeText(objectValue.title, dto.title),
      description: this.normalizeText(
        objectValue.description,
        dto.description?.trim() || `${dto.title} bo'yicha avtomatik test.`,
      ),
      questions,
    };
  }

  private normalizeSavedTopics(dto: CreateAiCourseDto): GeneratedTopic[] {
    return dto.selectedTopics.map((selectedTopic) =>
      this.normalizeGeneratedTopic(selectedTopic, selectedTopic, {
        includeTest: dto.includeTest,
        questionCount: dto.questionCount,
      }),
    );
  }

  private async createCourseWithUniqueSlug(
    input: {
      courseTitle: string;
      subject?: string;
      difficultyLevel?: string;
      topicCount: number;
      aiGenerated?: boolean;
    },
    actor: AuthenticatedUser,
  ) {
    const baseSlug = this.buildSlug(input.courseTitle);

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const slug = attempt === 0 ? baseSlug : `${baseSlug}-${attempt + 1}`;

      try {
        return await this.coursesService.createCourse(
          {
            title: input.courseTitle,
            slug,
            description: `${input.courseTitle} uchun AI yordamida tayyorlangan kurs to'plami.`,
            tags: [input.subject, input.difficultyLevel].filter(Boolean) as string[],
            difficultyLevel: input.difficultyLevel,
            estimatedDurationMinutes: input.topicCount * 45,
            locale: 'uz',
            aiGenerated: input.aiGenerated ?? true,
          },
          actor,
        );
      } catch (error) {
        if (error instanceof ConflictException) {
          continue;
        }

        throw error;
      }
    }

    throw new ConflictException('Could not generate a unique slug for the AI course');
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
    return this.aiMessageModel.find({ chatId, deletedAt: null }).sort({ createdAt: 1 }).lean();
  }

  async sendMessage(chatId: string, actor: AuthenticatedUser, dto: SendChatMessageDto) {
    this.aiSafetyService.validatePrompt(dto.message);
    const chat = await this.getOwnedChat(chatId, actor.sub);

    const userMessage = await this.aiMessageModel.create({
      chatId: new Types.ObjectId(chatId),
      userId: new Types.ObjectId(actor.sub),
      role: AiMessageRole.User,
      content: dto.message,
      moderationStatus: 'approved',
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    const historyDocs = await this.aiMessageModel
      .find({ chatId, deletedAt: null })
      .sort({ createdAt: 1 })
      .limit(20);

    const history = historyDocs
      .filter((item) => item.id !== userMessage.id)
      .map((item) => ({
        role: item.role === AiMessageRole.Assistant ? 'assistant' : 'user',
        content: item.content,
      })) as Array<{ role: 'user' | 'assistant'; content: string }>;

    const systemInstruction = this.promptTemplatesService.buildChatSystemPrompt(chat.contextType);
    const aiResult = await this.aiProviderService.generateText({
      systemInstruction,
      history,
      message: dto.message,
    });

    const assistantMessage = await this.aiMessageModel.create({
      chatId: new Types.ObjectId(chatId),
      userId: new Types.ObjectId(actor.sub),
      role: AiMessageRole.Assistant,
      content: aiResult.text,
      promptTemplate: chat.contextType,
      model: aiResult.model,
      promptTokens: aiResult.usage.promptTokens,
      candidateTokens: aiResult.usage.candidateTokens,
      totalTokens: aiResult.usage.totalTokens,
      moderationStatus: 'approved',
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    if (!chat.title || chat.title === 'Yangi AI yordamchi suhbati') {
      chat.title = dto.message.slice(0, 80);
    }
    chat.lastMessageAt = new Date();
    chat.updatedBy = new Types.ObjectId(actor.sub);
    await chat.save();

    await this.auditService.log({
      actorId: actor.sub,
      action: 'ai.chat.message',
      entity: AiChat.name,
      entityId: chat.id,
      metadata: { totalTokens: aiResult.usage.totalTokens },
    });

    return {
      userMessage,
      assistantMessage,
    };
  }

  async chat(actor: AuthenticatedUser, dto: StudentChatDto) {
    const chat =
      dto.chatId !== undefined
        ? await this.getOwnedChat(dto.chatId, actor.sub)
        : await this.createChat(actor, {
            title: dto.title ?? 'Yangi AI yordamchi suhbati',
            contextType: this.resolveChatContext(actor),
            subject: dto.subject,
          });

    const result = await this.sendMessage(chat.id, actor, { message: dto.message });

    return {
      chatId: chat.id,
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

    const prompt = this.promptTemplatesService.buildTeacherGenerationPrompt(dto);
    const instructionText = [
      prompt,
      dto.additionalInstructions ? `Qo‘shimcha talab: ${dto.additionalInstructions}` : '',
    ]
      .filter(Boolean)
      .join('\n');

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

    const aiResult = await this.aiProviderService.generateText({
      systemInstruction: instructionText,
      history: [],
      message: dto.sourceText,
    });

    const assistantMessage = await this.aiMessageModel.create({
      chatId: new Types.ObjectId(chat.id),
      userId: new Types.ObjectId(actor.sub),
      role: AiMessageRole.Assistant,
      content: aiResult.text,
      promptTemplate: dto.type,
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

    const providedTopics = (dto.topics ?? [])
      .map((item) => item.trim())
      .filter(Boolean);
    const fallbackTopics =
      providedTopics.length > 0
        ? providedTopics
        : Array.from({ length: dto.lessonCount }, (_value, index) => `Mavzu ${index + 1}`);

    const payload = await this.generateStructuredJson<{
      courseTitle?: string;
      subject?: string;
      difficultyLevel?: string;
      topics?: unknown[];
    }>(
      this.promptTemplatesService.buildTeacherCoursePlanPrompt(dto),
      `Kurs uchun mavzu rejasini tayyorlang: ${dto.courseTitle}`,
      'AI course plan',
      {
        timeoutMs: 30_000,
        maxRetries: 2,
      },
    );

    const topics = this.normalizePlanTopics(payload.topics, fallbackTopics, dto.lessonCount);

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
      courseTitle: this.normalizeText(payload.courseTitle, dto.courseTitle),
      subject: this.normalizeText(payload.subject, dto.subject?.trim() || ''),
      difficultyLevel: this.normalizeText(
        payload.difficultyLevel,
        dto.difficultyLevel?.trim() || '',
      ),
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

    const payload = await this.generateStructuredJson<{
      topic?: unknown;
      warnings?: string[];
    }>(
      this.promptTemplatesService.buildTeacherCourseTopicContentPrompt(dto),
      `Mavzu uchun kontent tayyorlang: ${dto.topic.title}`,
      `${dto.topic.title} uchun AI kontent`,
      {
        timeoutMs: 45_000,
        maxRetries: 2,
      },
    );

    const topic = this.normalizeGeneratedTopic(payload.topic ?? payload, dto.topic, {
      includeTest: dto.includeTest,
      questionCount: dto.questionCount,
    });
    const warnings = [...(payload.warnings ?? []), ...(topic.warnings ?? [])];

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

    const payload = await this.generateStructuredJson<{
      test?: Record<string, unknown>;
      title?: string;
      description?: string;
      questions?: unknown[];
    }>(
      this.promptTemplatesService.buildTeacherTestPrompt(dto),
      dto.sourceText,
      'AI test drafti',
      {
        timeoutMs: 45_000,
        maxRetries: 2,
      },
    );

    return this.normalizeGeneratedTest(payload.test ?? payload, dto);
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

    const generatedTopics = this.normalizeSavedTopics(dto);
    const warnings: string[] = [];
    const createdTests: string[] = [];
    let course: Awaited<ReturnType<typeof this.coursesService.createCourse>> | null = null;

    try {
      course = await this.createCourseWithUniqueSlug(
        {
          courseTitle: dto.courseTitle,
          subject: dto.subject,
          difficultyLevel: dto.difficultyLevel,
          topicCount: generatedTopics.length,
          aiGenerated: true,
        },
        actor,
      );

      for (const [index, topic] of generatedTopics.entries()) {
        warnings.push(...(topic.warnings ?? []));

        const moduleEntity = await this.coursesService.createModule(
          {
            courseId: course.id,
            title: topic.title,
            description: topic.description,
            content: topic.keyConcepts.length
              ? `Asosiy tushunchalar: ${topic.keyConcepts.join(', ')}`
              : topic.description,
            order: index + 1,
            estimatedDurationMinutes: 45,
            aiGenerated: true,
          },
          actor,
        );

        await this.coursesService.createLesson(
          {
            courseId: course.id,
            moduleId: moduleEntity.id,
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
        );

        if (dto.includeTest) {
          if (topic.test?.questions.length) {
            const createdTest = await this.testsService.create(
              {
                courseId: course.id,
                moduleId: moduleEntity.id,
                title: topic.test.title,
                description: topic.test.description,
                durationMinutes: Math.max(10, (dto.questionCount ?? 5) * 3),
                attemptsLimit: 1,
                showCorrectAnswers: false,
                shuffleQuestions: true,
                shuffleOptions: true,
                isPublished: true,
                aiGenerated: true,
                questions: topic.test.questions.map((question) => ({
                  prompt: question.prompt,
                  options: question.options,
                  correctOption: question.correctOption,
                  explanation: question.explanation,
                })),
              },
              actor,
            );
            createdTests.push(createdTest.id);
          } else {
            warnings.push(`${topic.title} uchun test savollari yaratilmadi.`);
          }
        }
      }
    } catch (error) {
      await Promise.all(
        createdTests.map((testId) =>
          this.testsService.remove(testId, actor).catch(() => ({ success: false })),
        ),
      );

      if (course) {
        await this.coursesService.archiveCourse(course.id, actor).catch(() => ({ success: false }));
      }

      if (error instanceof HttpException) {
        throw error;
      }

      throw new ServiceUnavailableException(
        'AI kurs mazmuni tayyorlandi, lekin bazaga saqlash bosqichida xatolik yuz berdi. Qayta urinib ko‘ring.',
      );
    }

    if (!course) {
      throw new ServiceUnavailableException('AI kursini saqlab bo‘lmadi');
    }

    await this.auditService.log({
      actorId: actor.sub,
      action: 'ai.course.created',
      entity: 'Course',
      entityId: course.id,
      metadata: {
        topicCount: generatedTopics.length,
        createdTests: createdTests.length,
        warningCount: warnings.length,
      },
    });

    return {
      courseId: course.id,
      createdTopicsCount: generatedTopics.length,
      createdTestsCount: createdTests.length,
      warnings,
      course: await this.coursesService.getCourseById(course.id, actor),
    };
  }
}
