import { aiBuildPending, AiCourseBuildWrite, createAiBuildRecord } from '../courses/ai-course-build';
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
import { CoursesService } from '../courses/courses.service';
import { GroupsService } from '../groups/groups.service';
import { CreateCourseTestDto } from './dto/create-course-test.dto';
import { SaveTestAnswerDto } from './dto/save-test-answer.dto';
import { SubmitDiagnosticDto } from './dto/submit-diagnostic.dto';
import { TestQuestionDto } from './dto/test-question.dto';
import { UpdateCourseTestDto } from './dto/update-course-test.dto';
import {
  CourseTest,
  CourseTestDocument,
  TestQuestion,
} from './schemas/course-test.schema';
import {
  TestAttempt,
  TestAttemptDocument,
  TestAttemptStatus,
} from './schemas/test-attempt.schema';

interface StudentTestState {
  attemptsUsed: number;
  attemptsRemaining: number;
  canStart: boolean;
  canRetake: boolean;
  hasActiveAttempt: boolean;
  latestAttemptId?: string;
  latestCompletedAttemptId?: string;
  activeAttempt?: TestAttemptDocument;
}

const entryDiagnosticQuestions = [
  {
    id: 'motion-graph-1',
    topic: 'Harakat va uning turlari',
    prompt: 'Masofa-vaqt grafigida chiziq qiyaligi ortsa, jism haqida qanday xulosa qilinadi?',
    options: [
      { key: 'A', text: 'Tezlik ortadi' },
      { key: 'B', text: 'Massa ortadi' },
      { key: 'C', text: 'Zaryad kamayadi' },
      { key: 'D', text: 'Bosim o‘zgarmaydi' },
    ],
    correctOption: 'A',
  },
  {
    id: 'force-1',
    topic: 'Kuch va uning turlari',
    prompt: 'Jism tinch holatda turganda unga ta’sir qiluvchi kuchlar yig‘indisi qanday bo‘ladi?',
    options: [
      { key: 'A', text: 'Doimo maksimal bo‘ladi' },
      { key: 'B', text: 'Nolga teng bo‘ladi' },
      { key: 'C', text: 'Faqat ishqalanishga bog‘liq' },
      { key: 'D', text: 'Faqat og‘irlikka teng bo‘ladi' },
    ],
    correctOption: 'B',
  },
  {
    id: 'ohm-1',
    topic: 'Elektr toki va uning qonunlari',
    prompt: 'Om qonuniga ko‘ra qarshilik o‘zgarmasa, kuchlanish ikki baravar oshsa tok kuchi qanday o‘zgaradi?',
    options: [
      { key: 'A', text: 'Ikki baravar oshadi' },
      { key: 'B', text: 'Ikki baravar kamayadi' },
      { key: 'C', text: 'Nolga teng bo‘ladi' },
      { key: 'D', text: 'O‘zgarmaydi' },
    ],
    correctOption: 'A',
  },
  {
    id: 'lens-1',
    topic: 'Geometrik optika',
    prompt: 'Linzaning optik kuchi qaysi kattalik bilan teskari bog‘langan?',
    options: [
      { key: 'A', text: 'Fokus masofasi' },
      { key: 'B', text: 'Jism massasi' },
      { key: 'C', text: 'Suyuqlik bosimi' },
      { key: 'D', text: 'Magnit induksiya' },
    ],
    correctOption: 'A',
  },
] as const;

@Injectable()
export class TestsService {
  constructor(
    @InjectModel(CourseTest.name)
    private readonly courseTestModel: Model<CourseTestDocument>,
    @InjectModel(TestAttempt.name)
    private readonly testAttemptModel: Model<TestAttemptDocument>,
    private readonly coursesService: CoursesService,
    private readonly groupsService: GroupsService,
    private readonly auditService: AuditService,
  ) {}

  private mapQuestions(questions: TestQuestionDto[] | undefined): TestQuestion[] {
    return (questions ?? []).map((question, index) => ({
      prompt: question.prompt,
      options: question.options,
      correctOption: question.correctOption,
      explanation: question.explanation,
      order: index + 1,
    })) as TestQuestion[];
  }

  private sanitizeForStudent(test: CourseTestDocument | CourseTest) {
    const raw = 'toObject' in test ? test.toObject() : test;
    return {
      ...raw,
      questions: (raw.questions ?? []).map((question) => ({
        _id: question._id,
        prompt: question.prompt,
        order: question.order,
        options: this.shuffleOptionsIfNeeded(raw.shuffleOptions, question.options),
      })),
    };
  }

  private shuffleOptionsIfNeeded(
    shuffle: boolean,
    options: Array<{ key: string; text: string }>,
  ): Array<{ key: string; text: string }> {
    const cloned = [...options];
    if (!shuffle) {
      return cloned;
    }

    for (let i = cloned.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [cloned[i], cloned[j]] = [cloned[j], cloned[i]];
    }

    return cloned;
  }

  private shuffleQuestionsIfNeeded(test: CourseTestDocument | CourseTest) {
    const raw = 'toObject' in test ? test.toObject() : test;
    const questions = [...(raw.questions ?? [])];

    if (!raw.shuffleQuestions) {
      return questions;
    }

    for (let i = questions.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [questions[i], questions[j]] = [questions[j], questions[i]];
    }

    return questions;
  }

  private async getTestOrThrow(testId: string): Promise<CourseTestDocument> {
    const test = await this.courseTestModel.findById(testId);

    if (!test || test.deletedAt) {
      throw new NotFoundException('Test not found');
    }

    return test;
  }

  private async assertTeacherAccessForTest(test: CourseTestDocument, actor: AuthenticatedUser) {
    if (actor.roles.includes(Role.Admin)) {
      return;
    }

    await this.coursesService.assertTeacherCourseAccess(test.courseId.toString(), actor);
  }

  private async assertStudentCanAccessTest(test: CourseTestDocument, studentId: string) {
    const isAssigned = await this.groupsService.isCourseAssignedToStudent(
      test.courseId.toString(),
      studentId,
    );

    if (!isAssigned || !test.isPublished) {
      throw new ForbiddenException('Test access denied');
    }
  }

  private buildStudentTestPayload(test: CourseTestDocument | CourseTest) {
    const raw = 'toObject' in test ? test.toObject() : test;
    return {
      ...raw,
      questions: this.shuffleQuestionsIfNeeded(raw).map((question) => ({
        _id: question._id,
        prompt: question.prompt,
        order: question.order,
        options: this.shuffleOptionsIfNeeded(raw.shuffleOptions, question.options),
      })),
    };
  }

  private calculateAttemptSummary(
    attempt: TestAttemptDocument | TestAttempt,
    test: CourseTestDocument | CourseTest,
  ) {
    const answerMap = new Map(
      attempt.answers.map((answer) => [answer.questionId.toString(), answer.selectedOption]),
    );
    const questions = test.questions ?? [];
    const totalQuestions = questions.length;
    const correctAnswersCount = questions.filter(
      (question) => answerMap.get(question._id?.toString() ?? '') === question.correctOption,
    ).length;
    const wrongAnswersCount = Math.max(totalQuestions - correctAnswersCount, 0);
    const answeredQuestionsCount = attempt.answers.length;
    const percentage =
      totalQuestions === 0 ? 0 : Math.round((correctAnswersCount / totalQuestions) * 100);
    const finishedAt = Math.min(Date.now(), attempt.expiresAt.getTime());
    const durationSeconds = Math.max(
      0,
      Math.round((finishedAt - attempt.startedAt.getTime()) / 1000),
    );

    return {
      correctAnswersCount,
      wrongAnswersCount,
      answeredQuestionsCount,
      totalQuestions,
      percentage,
      durationSeconds,
      submittedAt: new Date(finishedAt),
    };
  }

  private serializeAttempt(attempt?: TestAttemptDocument | TestAttempt) {
    if (!attempt) {
      return undefined;
    }

    const raw =
      ('toObject' in attempt ? attempt.toObject() : attempt) as TestAttempt & {
        _id?: Types.ObjectId | string;
        id?: string;
      };

    return {
      ...raw,
      _id: raw._id?.toString?.() ?? raw._id,
      testId: raw.testId?.toString?.() ?? raw.testId,
      courseId: raw.courseId?.toString?.() ?? raw.courseId,
      moduleId: raw.moduleId?.toString?.() ?? raw.moduleId,
      studentId: raw.studentId?.toString?.() ?? raw.studentId,
      answers: (raw.answers ?? []).map((answer) => ({
        ...answer,
        questionId: answer.questionId?.toString?.() ?? answer.questionId,
      })),
    };
  }

  private async finalizeAttemptRecord(
    attempt: TestAttemptDocument,
    test: CourseTestDocument | CourseTest,
    actorId: string,
  ): Promise<TestAttemptDocument> {
    const summary = this.calculateAttemptSummary(attempt, test);

    attempt.correctAnswersCount = summary.correctAnswersCount;
    attempt.totalQuestions = summary.totalQuestions;
    attempt.score = summary.percentage;
    attempt.durationSeconds = summary.durationSeconds;
    attempt.submittedAt = summary.submittedAt;
    attempt.status = TestAttemptStatus.Completed;
    attempt.updatedBy = new Types.ObjectId(actorId);
    await attempt.save();

    return attempt;
  }

  private async finalizeExpiredAttemptIfNeeded(
    attempt: TestAttemptDocument,
    test: CourseTestDocument,
    actorId: string,
  ): Promise<TestAttemptDocument> {
    if (
      attempt.status !== TestAttemptStatus.InProgress &&
      attempt.status !== TestAttemptStatus.Expired
    ) {
      return attempt;
    }

    if (
      attempt.status === TestAttemptStatus.InProgress &&
      attempt.expiresAt.getTime() > Date.now()
    ) {
      return attempt;
    }

    return this.finalizeAttemptRecord(attempt, test, actorId);
  }

  private async buildStudentStateMap(
    tests: CourseTestDocument[],
    studentId: string,
    options: {
      includeActiveAttempt?: boolean;
    } = {},
  ): Promise<Map<string, StudentTestState>> {
    const testIds = tests.map((test) => test._id);

    if (!testIds.length) {
      return new Map();
    }

    const attempts = await this.testAttemptModel
      .find({
        testId: { $in: testIds },
        studentId: new Types.ObjectId(studentId),
        deletedAt: null,
      })
      .sort({ startedAt: -1 });

    const attemptsByTest = new Map<string, TestAttemptDocument[]>();

    for (const attempt of attempts) {
      const grouped = attemptsByTest.get(attempt.testId.toString()) ?? [];
      grouped.push(attempt);
      attemptsByTest.set(attempt.testId.toString(), grouped);
    }

    const result = new Map<string, StudentTestState>();

    for (const test of tests) {
      const testId = test.id;
      const groupedAttempts = attemptsByTest.get(testId) ?? [];
      const normalizedAttempts: TestAttemptDocument[] = [];

      for (const attempt of groupedAttempts) {
        normalizedAttempts.push(
          await this.finalizeExpiredAttemptIfNeeded(attempt, test, studentId),
        );
      }

      const activeAttempt = normalizedAttempts.find(
        (attempt) => attempt.status === TestAttemptStatus.InProgress,
      );
      const completedAttempts = normalizedAttempts.filter(
        (attempt) =>
          attempt.status === TestAttemptStatus.Completed ||
          attempt.status === TestAttemptStatus.Expired,
      );
      const attemptsUsed = completedAttempts.length;
      const attemptsRemaining = Math.max(test.attemptsLimit - attemptsUsed, 0);
      const latestAttempt = normalizedAttempts[0];
      const latestCompletedAttempt = completedAttempts[0];

      result.set(testId, {
        attemptsUsed,
        attemptsRemaining,
        canStart: Boolean(activeAttempt) || attemptsRemaining > 0,
        canRetake: !activeAttempt && attemptsUsed > 0 && attemptsRemaining > 0,
        hasActiveAttempt: Boolean(activeAttempt),
        latestAttemptId: latestAttempt?.id,
        latestCompletedAttemptId: latestCompletedAttempt?.id,
        activeAttempt: options.includeActiveAttempt ? activeAttempt : undefined,
      });
    }

    return result;
  }

  async create(dto: CreateCourseTestDto, actor: AuthenticatedUser, build?: AiCourseBuildWrite) {
    if (build) await this.coursesService.getAiBuildCourse(dto.courseId, actor);
    else await this.coursesService.assertTeacherCourseAccess(dto.courseId, actor);

    const { doc: test, created } = await createAiBuildRecord<CourseTestDocument>(this.courseTestModel, {
      courseId: new Types.ObjectId(dto.courseId),
      moduleId: dto.moduleId ? new Types.ObjectId(dto.moduleId) : undefined,
      labId: dto.labId ? new Types.ObjectId(dto.labId) : undefined,
      teacherId: new Types.ObjectId(actor.sub),
      title: dto.title,
      description: dto.description,
      durationMinutes: dto.durationMinutes ?? 20,
      attemptsLimit: dto.attemptsLimit ?? 1,
      showCorrectAnswers: dto.showCorrectAnswers ?? false,
      shuffleQuestions: dto.shuffleQuestions ?? false,
      shuffleOptions: dto.shuffleOptions ?? false,
      isPublished: dto.isPublished ?? true,
      aiGenerated: dto.aiGenerated ?? false,
      questions: this.mapQuestions(dto.questions),
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    }, build);

    if (created) await this.auditService.log({
      actorId: actor.sub,
      action: 'test.created',
      entity: CourseTest.name,
      entityId: test.id,
    });

    return test;
  }

  async finishAiTests(courseId: string, actor: AuthenticatedUser) {
    await this.coursesService.getAiBuildCourse(courseId, actor);
    await this.courseTestModel.updateMany({ courseId, deletedAt: aiBuildPending }, { $set: { deletedAt: null } });
  }

  async list(actor: AuthenticatedUser, courseId?: string, moduleId?: string, labId?: string) {
    const filter: Record<string, unknown> = { deletedAt: null };

    if (courseId) {
      filter.courseId = courseId;
    }

    if (moduleId) {
      filter.moduleId = moduleId;
    }

    if (labId) {
      filter.labId = labId;
    }

    if (actor.roles.includes(Role.Teacher)) {
      filter.teacherId = new Types.ObjectId(actor.sub);
    }

    if (actor.roles.includes(Role.Student)) {
      const assignedCourseIds = await this.groupsService.getStudentAssignedCourseIds(actor.sub);
      filter.courseId = {
        $in: assignedCourseIds.map((id) => new Types.ObjectId(id)),
      };
      filter.isPublished = true;
    }

    const tests = await this.courseTestModel.find(filter).sort({ createdAt: -1 });

    if (!actor.roles.includes(Role.Student)) {
      return tests.map((test) => test.toObject());
    }

    const studentStateMap = await this.buildStudentStateMap(tests, actor.sub);

    return tests.map((test) => ({
      ...test.toObject(),
      studentState: (() => {
        const state = studentStateMap.get(test.id);

        if (!state) {
          return {
            attemptsUsed: 0,
            attemptsRemaining: test.attemptsLimit,
            canStart: true,
            canRetake: false,
            hasActiveAttempt: false,
          };
        }

        return {
          attemptsUsed: state.attemptsUsed,
          attemptsRemaining: state.attemptsRemaining,
          canStart: state.canStart,
          canRetake: state.canRetake,
          hasActiveAttempt: state.hasActiveAttempt,
          latestAttemptId: state.latestAttemptId,
          latestCompletedAttemptId: state.latestCompletedAttemptId,
        };
      })(),
    }));
  }

  getEntryDiagnostic() {
    return {
      id: 'entry-physics-diagnostic',
      title: 'Boshlang‘ich fizika diagnostikasi',
      description:
        'Natija zaif mavzular, mos moslashtirish va 5-10 daqiqalik takrorlash yo‘nalishlarini aniqlash uchun ishlatiladi.',
      questions: entryDiagnosticQuestions.map((question) => ({
        id: question.id,
        topic: question.topic,
        prompt: question.prompt,
        options: question.options,
      })),
    };
  }

  async submitEntryDiagnostic(dto: SubmitDiagnosticDto, actor: AuthenticatedUser) {
    const answerMap = new Map(
      dto.answers.map((answer) => [answer.questionId, answer.selectedOption]),
    );
    const details = entryDiagnosticQuestions.map((question) => {
      const selectedOption = answerMap.get(question.id);
      const isCorrect = selectedOption === question.correctOption;

      return {
        questionId: question.id,
        topic: question.topic,
        selectedOption,
        correctOption: question.correctOption,
        isCorrect,
      };
    });
    const correctAnswersCount = details.filter((item) => item.isCorrect).length;
    const score = Math.round((correctAnswersCount / entryDiagnosticQuestions.length) * 100);
    const weakTopics = Array.from(
      new Set(details.filter((item) => !item.isCorrect).map((item) => item.topic)),
    );

    await this.auditService.log({
      actorId: actor.sub,
      action: 'diagnostic.entry.submitted',
      entity: 'Diagnostic',
      entityId: 'entry-physics-diagnostic',
      metadata: {
        score,
        weakTopics,
      },
    });

    return {
      score,
      correctAnswersCount,
      totalQuestions: entryDiagnosticQuestions.length,
      weakTopics,
      knowledgeProfile: entryDiagnosticQuestions.map((question) => ({
        topic: question.topic,
        score: details.find((item) => item.questionId === question.id)?.isCorrect ? 100 : 0,
      })),
      recommendations: weakTopics.length
        ? weakTopics.map((topic) => ({
            topic,
            message: `${topic} bo‘yicha qisqa mikrodars va bitta amaliy mashqni qayta bajaring.`,
          }))
        : [
            {
              topic: 'Ikkinchi semestr fizikasi',
              message: 'Natija yaxshi. Keyingi bosqichda virtual laboratoriya yoki STEAM topshirig‘iga o‘ting.',
            },
          ],
      pdfResultAvailable: false,
    };
  }

  async getOne(testId: string, actor: AuthenticatedUser) {
    const test = await this.getTestOrThrow(testId);

    if (actor.roles.includes(Role.Student)) {
      await this.assertStudentCanAccessTest(test, actor.sub);
      const studentStateMap = await this.buildStudentStateMap([test], actor.sub, {
        includeActiveAttempt: true,
      });
      const studentState = studentStateMap.get(test.id);

      return {
        ...this.buildStudentTestPayload(test),
        studentState: studentState
          ? {
              attemptsUsed: studentState.attemptsUsed,
              attemptsRemaining: studentState.attemptsRemaining,
              canStart: studentState.canStart,
              canRetake: studentState.canRetake,
              hasActiveAttempt: studentState.hasActiveAttempt,
              latestAttemptId: studentState.latestAttemptId,
              latestCompletedAttemptId: studentState.latestCompletedAttemptId,
              activeAttempt: this.serializeAttempt(studentState.activeAttempt),
            }
          : {
              attemptsUsed: 0,
              attemptsRemaining: test.attemptsLimit,
              canStart: true,
              canRetake: false,
              hasActiveAttempt: false,
            },
      };
    }

    await this.assertTeacherAccessForTest(test, actor);
    return test;
  }

  async update(testId: string, dto: UpdateCourseTestDto, actor: AuthenticatedUser) {
    const test = await this.getTestOrThrow(testId);
    await this.assertTeacherAccessForTest(test, actor);

    if (dto.courseId) {
      await this.coursesService.assertTeacherCourseAccess(dto.courseId, actor);
      test.courseId = new Types.ObjectId(dto.courseId);
    }

    if (dto.moduleId !== undefined) {
      test.moduleId = dto.moduleId ? new Types.ObjectId(dto.moduleId) : undefined;
    }

    if (dto.labId !== undefined) {
      test.labId = dto.labId ? new Types.ObjectId(dto.labId) : undefined;
    }

    if (dto.title !== undefined) {
      test.title = dto.title;
    }

    if (dto.description !== undefined) {
      test.description = dto.description;
    }

    if (dto.durationMinutes !== undefined) {
      test.durationMinutes = dto.durationMinutes;
    }

    if (dto.attemptsLimit !== undefined) {
      test.attemptsLimit = dto.attemptsLimit;
    }

    if (dto.showCorrectAnswers !== undefined) {
      test.showCorrectAnswers = dto.showCorrectAnswers;
    }

    if (dto.shuffleQuestions !== undefined) {
      test.shuffleQuestions = dto.shuffleQuestions;
    }

    if (dto.shuffleOptions !== undefined) {
      test.shuffleOptions = dto.shuffleOptions;
    }

    if (dto.isPublished !== undefined) {
      test.isPublished = dto.isPublished;
    }

    if (dto.aiGenerated !== undefined) {
      test.aiGenerated = dto.aiGenerated;
    }

    if (dto.questions) {
      test.questions = this.mapQuestions(dto.questions);
    }

    test.updatedBy = new Types.ObjectId(actor.sub);
    await test.save();

    return test;
  }

  async remove(testId: string, actor: AuthenticatedUser) {
    const test = await this.getTestOrThrow(testId);
    await this.assertTeacherAccessForTest(test, actor);

    test.deletedAt = new Date();
    test.updatedBy = new Types.ObjectId(actor.sub);
    await test.save();

    return { success: true };
  }

  async addQuestion(testId: string, dto: TestQuestionDto, actor: AuthenticatedUser) {
    const test = await this.getTestOrThrow(testId);
    await this.assertTeacherAccessForTest(test, actor);

    test.questions.push({
      prompt: dto.prompt,
      options: dto.options,
      correctOption: dto.correctOption,
      explanation: dto.explanation,
      order: test.questions.length + 1,
    } as TestQuestion);
    test.updatedBy = new Types.ObjectId(actor.sub);
    await test.save();

    return test;
  }

  async updateQuestion(
    testId: string,
    questionId: string,
    dto: TestQuestionDto,
    actor: AuthenticatedUser,
  ) {
    const test = await this.getTestOrThrow(testId);
    await this.assertTeacherAccessForTest(test, actor);
    const question = test.questions.find((item) => item._id?.toString() === questionId);

    if (!question) {
      throw new NotFoundException('Question not found');
    }

    question.prompt = dto.prompt;
    question.options = dto.options as any;
    question.correctOption = dto.correctOption;
    question.explanation = dto.explanation;
    test.updatedBy = new Types.ObjectId(actor.sub);
    await test.save();

    return test;
  }

  async removeQuestion(testId: string, questionId: string, actor: AuthenticatedUser) {
    const test = await this.getTestOrThrow(testId);
    await this.assertTeacherAccessForTest(test, actor);

    test.questions = test.questions
      .filter((item) => item._id?.toString() !== questionId)
      .map((item, index) => ({
        _id: item._id,
        prompt: item.prompt,
        options: item.options,
        correctOption: item.correctOption,
        explanation: item.explanation,
        order: index + 1,
      })) as any;
    test.updatedBy = new Types.ObjectId(actor.sub);
    await test.save();

    return { success: true };
  }

  async startAttempt(testId: string, actor: AuthenticatedUser) {
    const test = await this.getTestOrThrow(testId);
    await this.assertStudentCanAccessTest(test, actor.sub);

    const existingAttempt = await this.testAttemptModel.findOne({
      testId: test._id,
      studentId: new Types.ObjectId(actor.sub),
      status: TestAttemptStatus.InProgress,
      deletedAt: null,
    });

    if (existingAttempt) {
      const normalizedAttempt = await this.finalizeExpiredAttemptIfNeeded(
        existingAttempt,
        test,
        actor.sub,
      );

      if (normalizedAttempt.status === TestAttemptStatus.InProgress) {
        return {
          attempt: this.serializeAttempt(normalizedAttempt),
          test: this.buildStudentTestPayload(test),
        };
      }
    }

    const attemptsCount = await this.testAttemptModel.countDocuments({
      testId: test._id,
      studentId: new Types.ObjectId(actor.sub),
      deletedAt: null,
      status: { $in: [TestAttemptStatus.Completed, TestAttemptStatus.Expired] },
    });

    if (attemptsCount >= test.attemptsLimit) {
      throw new ForbiddenException('Attempts limit reached');
    }

    const attempt = await this.testAttemptModel.create({
      testId: test._id,
      courseId: test.courseId,
      moduleId: test.moduleId,
      studentId: new Types.ObjectId(actor.sub),
      status: TestAttemptStatus.InProgress,
      startedAt: new Date(),
      expiresAt: new Date(Date.now() + test.durationMinutes * 60_000),
      totalQuestions: test.questions.length,
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    return {
      attempt: this.serializeAttempt(attempt),
      test: this.buildStudentTestPayload(test),
    };
  }

  private async getAttemptForStudent(attemptId: string, studentId: string) {
    const attempt = await this.testAttemptModel.findById(attemptId);

    if (!attempt || attempt.deletedAt) {
      throw new NotFoundException('Test attempt not found');
    }

    if (attempt.studentId.toString() !== studentId) {
      throw new ForbiddenException('Attempt access denied');
    }

    return attempt;
  }

  async saveAnswer(attemptId: string, dto: SaveTestAnswerDto, actor: AuthenticatedUser) {
    const attempt = await this.getAttemptForStudent(attemptId, actor.sub);
    const test = await this.getTestOrThrow(attempt.testId.toString());

    if (attempt.status !== TestAttemptStatus.InProgress) {
      throw new BadRequestException('Attempt is already finished');
    }

    const existingAnswer = attempt.answers.find(
      (answer) => answer.questionId.toString() === dto.questionId,
    );

    if (existingAnswer) {
      existingAnswer.selectedOption = dto.selectedOption;
      existingAnswer.answeredAt = new Date();
    } else {
      attempt.answers.push({
        questionId: new Types.ObjectId(dto.questionId),
        selectedOption: dto.selectedOption,
        answeredAt: new Date(),
      } as any);
    }

    attempt.updatedBy = new Types.ObjectId(actor.sub);
    if (attempt.expiresAt.getTime() <= Date.now()) {
      return this.serializeAttempt(await this.finalizeAttemptRecord(attempt, test, actor.sub));
    }

    await attempt.save();

    return this.serializeAttempt(attempt);
  }

  async finishAttempt(attemptId: string, actor: AuthenticatedUser) {
    const attempt = await this.getAttemptForStudent(attemptId, actor.sub);
    const test = await this.getTestOrThrow(attempt.testId.toString());

    if (attempt.status === TestAttemptStatus.Completed) {
      return this.getAttempt(attemptId, actor);
    }

    await this.finalizeAttemptRecord(attempt, test, actor.sub);

    return this.getAttempt(attemptId, actor);
  }

  async getAttempt(attemptId: string, actor: AuthenticatedUser) {
    const attempt = await this.getAttemptForStudent(attemptId, actor.sub);
    const test = await this.getTestOrThrow(attempt.testId.toString());
    const normalizedAttempt = await this.finalizeExpiredAttemptIfNeeded(attempt, test, actor.sub);
    const summary = this.calculateAttemptSummary(normalizedAttempt, test);
    const studentStateMap = await this.buildStudentStateMap([test], actor.sub);
    const studentState = studentStateMap.get(test.id);

    return {
      attempt: this.serializeAttempt(normalizedAttempt),
      summary: {
        score: normalizedAttempt.score,
        percentage: normalizedAttempt.score,
        correctAnswersCount: normalizedAttempt.correctAnswersCount,
        wrongAnswersCount: summary.wrongAnswersCount,
        answeredQuestionsCount: summary.answeredQuestionsCount,
        totalQuestions: normalizedAttempt.totalQuestions,
        durationSeconds: normalizedAttempt.durationSeconds,
        showCorrectAnswers: test.showCorrectAnswers,
        attemptsUsed: studentState?.attemptsUsed ?? 0,
        attemptsRemaining: studentState?.attemptsRemaining ?? 0,
        canRetake: studentState?.canRetake ?? false,
      },
      details: test.showCorrectAnswers
        ? test.questions.map((question) => ({
            questionId: question._id,
            prompt: question.prompt,
            selectedOption:
              normalizedAttempt.answers.find(
                (answer) => answer.questionId.toString() === question._id?.toString(),
              )
                ?.selectedOption ?? null,
            correctOption: question.correctOption,
            isCorrect:
              normalizedAttempt.answers.find(
                (answer) => answer.questionId.toString() === question._id?.toString(),
              )
                ?.selectedOption === question.correctOption,
            explanation: question.explanation,
          }))
        : [],
    };
  }
}


