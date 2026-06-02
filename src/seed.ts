import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { promises as fs } from 'fs';
import { join } from 'path';
import { Model, Types } from 'mongoose';
import { AppModule } from './app.module';
import { Role } from './common/enums/role.enum';
import { PublishStatus } from './common/enums/publish-status.enum';
import { MaterialVisibility } from './common/enums/material-visibility.enum';
import { User, UserDocument } from './modules/users/schemas/user.schema';
import { UsersService } from './modules/users/users.service';
import { RefreshToken, RefreshTokenDocument } from './modules/auth/schemas/refresh-token.schema';
import { Course, CourseDocument } from './modules/courses/schemas/course.schema';
import {
  CourseModuleEntity,
  CourseModuleEntityDocument,
} from './modules/courses/schemas/course-module.schema';
import { Lesson, LessonDocument } from './modules/courses/schemas/lesson.schema';
import { MicroLesson, MicroLessonDocument } from './modules/courses/schemas/micro-lesson.schema';
import {
  Enrollment,
  EnrollmentDocument,
  EnrollmentStatus,
} from './modules/courses/schemas/enrollment.schema';
import {
  LessonProgress,
  LessonProgressDocument,
  LessonProgressStatus,
} from './modules/courses/schemas/lesson-progress.schema';
import { StoredFile, StoredFileDocument } from './modules/files/schemas/stored-file.schema';
import { Material, MaterialDocument } from './modules/materials/schemas/material.schema';
import { AiChat, AiChatDocument, AiChatContextType } from './modules/ai/schemas/ai-chat.schema';
import {
  AiMessage,
  AiMessageDocument,
  AiMessageRole,
} from './modules/ai/schemas/ai-message.schema';
import {
  InteractivePackage,
  InteractivePackageDocument,
  InteractivePackageType,
} from './modules/interactive/schemas/interactive-package.schema';
import {
  InteractiveAttempt,
  InteractiveAttemptDocument,
} from './modules/interactive/schemas/interactive-attempt.schema';
import {
  InteractiveResult,
  InteractiveResultDocument,
} from './modules/interactive/schemas/interactive-result.schema';
import { Scenario, ScenarioDocument } from './modules/scenarios/schemas/scenario.schema';
import {
  ScenarioNode,
  ScenarioNodeDocument,
  ScenarioNodeType,
} from './modules/scenarios/schemas/scenario-node.schema';
import {
  ScenarioChoice,
  ScenarioChoiceDocument,
} from './modules/scenarios/schemas/scenario-choice.schema';
import { ScenarioRun, ScenarioRunDocument } from './modules/scenarios/schemas/scenario-run.schema';
import {
  ScenarioDecisionLog,
  ScenarioDecisionLogDocument,
} from './modules/scenarios/schemas/scenario-decision-log.schema';
import { Note, NoteDocument } from './modules/notes/schemas/note.schema';
import { Assignment, AssignmentDocument } from './modules/assignments/schemas/assignment.schema';
import {
  Submission,
  SubmissionDocument,
  SubmissionStatus,
} from './modules/assignments/schemas/submission.schema';
import {
  Notification,
  NotificationDocument,
  NotificationType,
} from './modules/notifications/schemas/notification.schema';
import { AuditLog, AuditLogDocument } from './modules/audit/schemas/audit-log.schema';

async function ensureDemoFiles(): Promise<void> {
  const materialPath = join(process.cwd(), 'uploads', 'materials', 'astro-kuzatuv-qollanma.txt');
  const packagePath = join(process.cwd(), 'uploads', 'packages', 'demo-package.zip');

  await fs.mkdir(join(process.cwd(), 'uploads', 'materials'), { recursive: true });
  await fs.mkdir(join(process.cwd(), 'uploads', 'packages'), { recursive: true });
  await fs.writeFile(materialPath, 'InkluSteam.uz kuzatuv qo\'llanmasi', 'utf8');
  await fs.writeFile(packagePath, 'PK\x03\x04demo', 'utf8');
}

async function bootstrap(): Promise<void> {
  await ensureDemoFiles();
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const usersService = app.get(UsersService);
    const userModel = app.get<Model<UserDocument>>(getModelToken(User.name));
    const refreshTokenModel = app.get<Model<RefreshTokenDocument>>(getModelToken(RefreshToken.name));
    const courseModel = app.get<Model<CourseDocument>>(getModelToken(Course.name));
    const moduleModel = app.get<Model<CourseModuleEntityDocument>>(
      getModelToken(CourseModuleEntity.name),
    );
    const lessonModel = app.get<Model<LessonDocument>>(getModelToken(Lesson.name));
    const microLessonModel = app.get<Model<MicroLessonDocument>>(getModelToken(MicroLesson.name));
    const enrollmentModel = app.get<Model<EnrollmentDocument>>(getModelToken(Enrollment.name));
    const lessonProgressModel = app.get<Model<LessonProgressDocument>>(
      getModelToken(LessonProgress.name),
    );
    const storedFileModel = app.get<Model<StoredFileDocument>>(getModelToken(StoredFile.name));
    const materialModel = app.get<Model<MaterialDocument>>(getModelToken(Material.name));
    const aiChatModel = app.get<Model<AiChatDocument>>(getModelToken(AiChat.name));
    const aiMessageModel = app.get<Model<AiMessageDocument>>(getModelToken(AiMessage.name));
    const interactivePackageModel = app.get<Model<InteractivePackageDocument>>(
      getModelToken(InteractivePackage.name),
    );
    const interactiveAttemptModel = app.get<Model<InteractiveAttemptDocument>>(
      getModelToken(InteractiveAttempt.name),
    );
    const interactiveResultModel = app.get<Model<InteractiveResultDocument>>(
      getModelToken(InteractiveResult.name),
    );
    const scenarioModel = app.get<Model<ScenarioDocument>>(getModelToken(Scenario.name));
    const scenarioNodeModel = app.get<Model<ScenarioNodeDocument>>(getModelToken(ScenarioNode.name));
    const scenarioChoiceModel = app.get<Model<ScenarioChoiceDocument>>(
      getModelToken(ScenarioChoice.name),
    );
    const scenarioRunModel = app.get<Model<ScenarioRunDocument>>(getModelToken(ScenarioRun.name));
    const scenarioDecisionLogModel = app.get<Model<ScenarioDecisionLogDocument>>(
      getModelToken(ScenarioDecisionLog.name),
    );
    const noteModel = app.get<Model<NoteDocument>>(getModelToken(Note.name));
    const assignmentModel = app.get<Model<AssignmentDocument>>(getModelToken(Assignment.name));
    const submissionModel = app.get<Model<SubmissionDocument>>(getModelToken(Submission.name));
    const notificationModel = app.get<Model<NotificationDocument>>(
      getModelToken(Notification.name),
    );
    const auditLogModel = app.get<Model<AuditLogDocument>>(getModelToken(AuditLog.name));

    await Promise.all([
      auditLogModel.deleteMany({}),
      notificationModel.deleteMany({}),
      submissionModel.deleteMany({}),
      assignmentModel.deleteMany({}),
      noteModel.deleteMany({}),
      scenarioDecisionLogModel.deleteMany({}),
      scenarioRunModel.deleteMany({}),
      scenarioChoiceModel.deleteMany({}),
      scenarioNodeModel.deleteMany({}),
      scenarioModel.deleteMany({}),
      interactiveResultModel.deleteMany({}),
      interactiveAttemptModel.deleteMany({}),
      interactivePackageModel.deleteMany({}),
      aiMessageModel.deleteMany({}),
      aiChatModel.deleteMany({}),
      materialModel.deleteMany({}),
      storedFileModel.deleteMany({}),
      lessonProgressModel.deleteMany({}),
      enrollmentModel.deleteMany({}),
      microLessonModel.deleteMany({}),
      lessonModel.deleteMany({}),
      moduleModel.deleteMany({}),
      courseModel.deleteMany({}),
      refreshTokenModel.deleteMany({}),
      userModel.deleteMany({}),
    ]);

    const password = process.env.DEFAULT_PASSWORD ?? 'inklusteam123!';
    const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@inklusteam.uz';
    const adminPassword = process.env.ADMIN_PASSWORD ?? password;

    const admin = await usersService.createUser({
      firstName: 'Admin',
      lastName: 'User',
      email: adminEmail,
      password: adminPassword,
      roles: [Role.Admin],
      isSystemAdmin: true,
    });
    const teacher = await usersService.createUser({
      firstName: 'Teacher',
      lastName: 'User',
      email: 'teacher@inklusteam.uz',
      password,
      roles: [Role.Teacher],
    });
    const student = await usersService.createUser({
      firstName: 'Student',
      lastName: 'User',
      email: 'student@inklusteam.uz',
      password,
      roles: [Role.Student],
    });

    const course = await courseModel.create({
      title: 'Astronomiya asoslari',
      slug: 'astronomiya-asoslari',
      description:
        'Quyosh tizimi, osmon koordinatalari va kuzatuv ko‘nikmalari bo‘yicha mikro-o‘quv kursi.',
      tags: ['astronomiya', 'quyosh-tizimi', 'uzbek'],
      difficultyLevel: 'beginner',
      estimatedDurationMinutes: 180,
      mediaType: 'mixed',
      locale: 'uz',
      teacherId: teacher._id,
      assignedTeacherIds: [teacher._id],
      publishStatus: PublishStatus.Published,
      publishedAt: new Date(),
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    const courseModule = await moduleModel.create({
      courseId: course._id,
      title: 'Quyosh tizimi va kuzatuvlar',
      description: 'Oy fazalari, sayyoralar va osmon jismlarini kuzatish asoslari.',
      order: 1,
      estimatedDurationMinutes: 90,
      publishStatus: PublishStatus.Published,
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    const lesson = await lessonModel.create({
      courseId: course._id,
      moduleId: courseModule._id,
      title: 'Oy fazalari va kuzatuv',
      description: 'Oy fazalarining paydo bo‘lish sabablari va kuzatuv tartibi.',
      content: 'Oy, Yer va Quyosh geometriyasi asosida fazalarni tushuntirish.',
      order: 1,
      tags: ['oy', 'kuzatuv'],
      difficultyLevel: 'beginner',
      estimatedDurationMinutes: 30,
      mediaType: 'video',
      publishStatus: PublishStatus.Published,
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    const microLesson1 = await microLessonModel.create({
      courseId: course._id,
      moduleId: courseModule._id,
      lessonId: lesson._id,
      title: '5 daqiqalik oy fazasi mashqi',
      description: 'Tezkor kuzatuv mashqi',
      content: 'Oy fazasini rasm va sana asosida aniqlash',
      order: 1,
      estimatedDurationMinutes: 5,
      publishStatus: PublishStatus.Published,
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    const microLesson2 = await microLessonModel.create({
      courseId: course._id,
      moduleId: courseModule._id,
      lessonId: lesson._id,
      title: 'Oy fazalari bo‘yicha mini test',
      description: 'Qisqa tekshiruv',
      content: 'Oy fazalari va kuzatuvga oid savollar',
      order: 2,
      estimatedDurationMinutes: 7,
      publishStatus: PublishStatus.Published,
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    await enrollmentModel.create({
      courseId: course._id,
      studentId: student._id,
      status: EnrollmentStatus.Active,
      progressPercent: 40,
      completedLessonsCount: 0,
      completedMicroLessonsCount: 1,
      enrolledAt: new Date(),
      lastActivityAt: new Date(),
      createdBy: student._id,
      updatedBy: student._id,
    });

    await lessonProgressModel.create([
      {
        courseId: course._id,
        moduleId: courseModule._id,
        lessonId: lesson._id,
        microLessonId: microLesson1._id,
        studentId: student._id,
        status: LessonProgressStatus.Completed,
        progressPercent: 100,
        timeSpentSeconds: 420,
        completedAt: new Date(),
        createdBy: student._id,
        updatedBy: student._id,
      },
      {
        courseId: course._id,
        moduleId: courseModule._id,
        lessonId: lesson._id,
        microLessonId: microLesson2._id,
        studentId: student._id,
        status: LessonProgressStatus.InProgress,
        progressPercent: 45,
        timeSpentSeconds: 180,
        createdBy: student._id,
        updatedBy: student._id,
      },
    ]);

    const baseUrl = process.env.STORAGE_PUBLIC_BASE_URL ?? 'http://localhost:7000';
    const storedMaterialFile = await storedFileModel.create({
      originalName: 'astro-kuzatuv-qollanma.txt',
      safeFileName: 'astro-kuzatuv-qollanma.txt',
      extension: '.txt',
      mimeType: 'text/plain',
      size: 32,
      storageKey: 'materials/astro-kuzatuv-qollanma.txt',
      url: `${baseUrl}/uploads/materials/astro-kuzatuv-qollanma.txt`,
      storageDriver: 'local',
      uploadedBy: teacher._id,
      relatedType: 'material',
      relatedId: lesson._id.toString(),
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    await materialModel.create({
      title: 'Kuzatuv qo‘llanmasi',
      description: 'Oy fazalarini kuzatish uchun qisqa ko‘rsatma',
      fileId: storedMaterialFile._id,
      fileUrl: storedMaterialFile.url,
      storagePath: storedMaterialFile.storageKey,
      fileType: 'document',
      fileSize: storedMaterialFile.size,
      mimeType: storedMaterialFile.mimeType,
      lessonId: lesson._id,
      moduleId: courseModule._id,
      uploadedBy: teacher._id,
      visibility: MaterialVisibility.EnrolledStudents,
      downloadable: true,
      previewable: true,
      order: 1,
      viewCount: 4,
      downloadCount: 2,
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    const aiChat = await aiChatModel.create({
      userId: student._id,
      title: 'Astronomiya bo‘yicha yordam',
      contextType: AiChatContextType.StudentAssistant,
      subject: 'Oy fazalari',
      lastMessageAt: new Date(),
      createdBy: student._id,
      updatedBy: student._id,
    });

    await aiMessageModel.create([
      {
        chatId: aiChat._id,
        userId: student._id,
        role: AiMessageRole.User,
        content: 'Oy fazalari nima uchun almashishini oddiy tushuntirib bering.',
        createdBy: student._id,
        updatedBy: student._id,
      },
      {
        chatId: aiChat._id,
        userId: student._id,
        role: AiMessageRole.Assistant,
        content: 'Oy fazalari Oy, Yer va Quyoshning o‘zaro joylashuvi o‘zgargani uchun almashadi.',
        model: 'openai/gpt-oss-120b:free',
        promptTokens: 25,
        candidateTokens: 40,
        totalTokens: 65,
        createdBy: student._id,
        updatedBy: student._id,
      },
    ]);

    const storedPackageFile = await storedFileModel.create({
      originalName: 'demo-package.zip',
      safeFileName: 'demo-package.zip',
      extension: '.zip',
      mimeType: 'application/zip',
      size: 16,
      storageKey: 'packages/demo-package.zip',
      url: `${baseUrl}/uploads/packages/demo-package.zip`,
      storageDriver: 'local',
      uploadedBy: teacher._id,
      relatedType: 'interactive_package',
      relatedId: lesson._id.toString(),
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    const interactivePackage = await interactivePackageModel.create({
      title: 'Oy fazalari bo‘yicha interaktiv mashq',
      description: 'Virtual laboratoriya metadata namunasi',
      packageType: InteractivePackageType.Scorm,
      fileId: storedPackageFile._id,
      fileUrl: storedPackageFile.url,
      storagePath: storedPackageFile.storageKey,
      metadata: { attemptsAllowed: 3 },
      lessonId: lesson._id,
      moduleId: courseModule._id,
      uploadedBy: teacher._id,
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    const interactiveAttempt = await interactiveAttemptModel.create({
      packageId: interactivePackage._id,
      studentId: student._id,
      lessonId: lesson._id,
      status: 'completed',
      startedAt: new Date(Date.now() - 600_000),
      completedAt: new Date(),
      interactionLogs: [
        {
          eventType: 'answer',
          itemId: 'q1',
          payload: { value: '12' },
          createdAt: new Date(),
        },
      ],
      createdBy: student._id,
      updatedBy: student._id,
    });

    await interactiveResultModel.create({
      attemptId: interactiveAttempt._id,
      packageId: interactivePackage._id,
      studentId: student._id,
      score: 85,
      maxScore: 100,
      completed: true,
      timeSpentSeconds: 480,
      rawData: { passed: true },
      createdBy: student._id,
      updatedBy: student._id,
    });

    const scenario = await scenarioModel.create({
      title: 'Virtual laboratoriyada kuzatuv qarori',
      description: 'Oy fazalarini tahlil qilish bo‘yicha mini ssenariy',
      courseId: course._id,
      lessonId: lesson._id,
      tags: ['astronomiya', 'virtual-lab'],
      isPublished: true,
      passingScore: 5,
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    const startNode = await scenarioNodeModel.create({
      scenarioId: scenario._id,
      title: 'Boshlanish',
      content: 'O‘quvchi oy fazasi bo‘yicha noto‘g‘ri xulosa chiqardi, qanday yo‘l tutasiz?',
      nodeType: ScenarioNodeType.Start,
      order: 1,
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });
    const endNode = await scenarioNodeModel.create({
      scenarioId: scenario._id,
      title: 'Yakun',
      content: 'O‘quvchi kuzatuv jadvali yordamida fazani to‘g‘ri tushuntirdi.',
      nodeType: ScenarioNodeType.End,
      order: 2,
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });
    scenario.initialNodeId = startNode._id as Types.ObjectId;
    await scenario.save();

    const choice = await scenarioChoiceModel.create({
      scenarioId: scenario._id,
      nodeId: startNode._id,
      label: 'Kuzatuv jadvali bilan tushuntiraman',
      nextNodeId: endNode._id,
      scoreDelta: 7,
      recommendation: 'Oy, Yer va Quyosh joylashuvini diagramma bilan bog‘lash foydali.',
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    const scenarioRun = await scenarioRunModel.create({
      scenarioId: scenario._id,
      studentId: student._id,
      currentNodeId: endNode._id,
      status: 'completed',
      score: 7,
      pathNodeIds: [startNode._id, endNode._id],
      pathChoiceIds: [choice._id],
      startedAt: new Date(Date.now() - 300_000),
      completedAt: new Date(),
      finalFeedback: 'Siz kuzatuvga asoslangan maqbul qaror qabul qildingiz.',
      recommendations: ['O‘quvchining javobini yana bir kuzatuv savoli bilan mustahkamlang.'],
      createdBy: student._id,
      updatedBy: student._id,
    });

    await scenarioDecisionLogModel.create({
      runId: scenarioRun._id,
      scenarioId: scenario._id,
      nodeId: startNode._id,
      choiceId: choice._id,
      scoreAfterDecision: 7,
      createdBy: student._id,
      updatedBy: student._id,
    });

    await noteModel.create({
      userId: student._id,
      title: 'Muhim kuzatuv',
      body: 'Oy fazasi Quyoshdan kelayotgan yorug‘lik ko‘rinishiga bog‘liq.',
      courseId: course._id.toString(),
      lessonId: lesson._id.toString(),
      pinned: true,
      tags: ['formula'],
      createdBy: student._id,
      updatedBy: student._id,
    });

    const assignment = await assignmentModel.create({
      title: 'Oy fazalari kuzatuv hisoboti',
      description: 'Bir haftalik kuzatuv jadvali va qisqa xulosa yozing.',
      courseId: course._id,
      moduleId: courseModule._id,
      lessonId: lesson._id,
      teacherId: teacher._id,
      dueAt: new Date(Date.now() + 3 * 86_400_000),
      maxScore: 100,
      rubric: [{ title: 'Aniqlik', description: 'Kuzatuv xulosasi dalil bilan asoslanishi kerak', weight: 70 }],
      allowedSubmissionTypes: ['text'],
      isPublished: true,
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    await submissionModel.create({
      assignmentId: assignment._id,
      studentId: student._id,
      textContent: '1-kun: Oy o‘suvchi hilol ko‘rinishida kuzatildi ...',
      links: [],
      fileIds: [],
      status: SubmissionStatus.Submitted,
      submittedAt: new Date(),
      createdBy: student._id,
      updatedBy: student._id,
    });

    await notificationModel.create([
      {
        userId: student._id,
        type: NotificationType.NewMaterial,
        title: 'Yangi material',
        message: 'Kuzatuv qo‘llanmasi yuklandi',
        data: { lessonId: lesson._id.toString() },
        createdBy: teacher._id,
        updatedBy: teacher._id,
      },
      {
        userId: teacher._id,
        type: NotificationType.CourseUpdate,
        title: 'Yangi yozilish',
        message: 'Talaba kursga muvaffaqiyatli yozildi',
        data: { courseId: course._id.toString() },
        createdBy: admin._id,
        updatedBy: admin._id,
      },
    ]);

    console.log('Seed completed successfully');
    console.log(`Admin: ${adminEmail} / ${adminPassword}`);
    console.log(`Teacher: teacher@inklusteam.uz / ${password}`);
    console.log(`Student: student@inklusteam.uz / ${password}`);
  } finally {
    await app.close();
  }
}

void bootstrap();
