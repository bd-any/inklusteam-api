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
import { CourseTest, CourseTestDocument } from './modules/tests/schemas/course-test.schema';
import { TestAttempt, TestAttemptDocument } from './modules/tests/schemas/test-attempt.schema';
import {
  LabSubmission,
  LabSubmissionDocument,
} from './modules/labs/schemas/lab-submission.schema';
import { VirtualLab, VirtualLabDocument } from './modules/labs/schemas/virtual-lab.schema';
import { virtualLabSeeds } from './modules/labs/virtual-labs.seed';
import {
  Notification,
  NotificationDocument,
  NotificationType,
} from './modules/notifications/schemas/notification.schema';
import { AuditLog, AuditLogDocument } from './modules/audit/schemas/audit-log.schema';

const physicsTopics = [
  {
    number: 16,
    title: 'Harakat va uning turlari',
    description: 'Harakatni masofa, vaqt, tezlik va grafiklar orqali tahlil qilish.',
    labType: 'motion-graphs',
  },
  {
    number: 17,
    title: 'Kuch va uning turlari',
    description: 'Og‘irlik, elastiklik, ishqalanish va muvozanat kuchlarini ajratish.',
    labType: 'force-balance',
  },
  {
    number: 18,
    title: 'Energiya va uning turlari',
    description: 'Kinetik, potensial va elektr energiyasi almashinuvi.',
    labType: 'energy-transfer',
  },
  {
    number: 19,
    title: 'Mexanik tebranishlar va to‘lqinlar',
    description: 'Amplituda, davr, chastota va to‘lqin uzunligini modellashtirish.',
    labType: 'waves',
  },
  {
    number: 20,
    title: 'Statika va gidrostatika',
    description: 'Muvozanat, bosim, Arximed kuchi va suyuqlikdagi kuchlar.',
    labType: 'hydrostatics',
  },
  {
    number: 21,
    title: 'Moddaning agregat holatlari',
    description: 'Qattiq, suyuq, gaz va plazma holatlarini zarracha modeli bilan tushuntirish.',
    labType: 'matter-states',
  },
  {
    number: 22,
    title: 'Suyuqliklarning sirt xossalari',
    description: 'Sirt tarangligi, namlanish va kapillyarlik hodisalari.',
    labType: 'surface-tension',
  },
  {
    number: 23,
    title: 'Elektr maydoni',
    description: 'Zaryadlar, maydon chiziqlari va potensial farq tushunchasi.',
    labType: 'electric-field',
  },
  {
    number: 24,
    title: 'Elektr toki va uning qonunlari',
    description: 'Tok kuchi, kuchlanish, qarshilik va Om qonunini tajriba bilan tekshirish.',
    labType: 'ohms-law',
  },
  {
    number: 25,
    title: 'Magnit maydoni',
    description: 'Magnit maydon chiziqlari, elektromagnit va tokning magnit ta’siri.',
    labType: 'magnetic-field',
  },
  {
    number: 26,
    title: 'Muqobil energiya manbalari',
    description: 'Quyosh va boshqa energiya manbalarining samaradorligini solishtirish.',
    labType: 'solar-battery',
  },
  {
    number: 27,
    title: 'Geometrik optika',
    description: 'Yorug‘likning qaytishi, sinishi, linza va tasvir hosil bo‘lishi.',
    labType: 'lens-power',
  },
  {
    number: 28,
    title: 'To‘lqin optikasi',
    description: 'Interferensiya, difraksiya va yorug‘likning to‘lqin xossalari.',
    labType: 'wave-optics',
  },
  {
    number: 29,
    title: 'Atom va yadro tuzilishi',
    description: 'Atom modeli, yadro tarkibi, izotop va radioaktivlik asoslari.',
    labType: 'radiation-dose',
  },
  {
    number: 30,
    title: 'Zanjir reaksiyalar',
    description: 'Yadro bo‘linishi, zanjir reaksiya shartlari va xavfsizlik konteksti.',
    labType: 'chain-reaction',
  },
];

async function ensureDemoFiles(): Promise<void> {
  const materialPath = join(process.cwd(), 'uploads', 'materials', 'om-qonuni-qollanma.txt');
  const packagePath = join(process.cwd(), 'uploads', 'packages', 'demo-package.zip');

  await fs.mkdir(join(process.cwd(), 'uploads', 'materials'), { recursive: true });
  await fs.mkdir(join(process.cwd(), 'uploads', 'packages'), { recursive: true });
  await fs.writeFile(materialPath, 'InkluSteam.uz Om qonuni virtual laboratoriya qo‘llanmasi', 'utf8');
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
    const courseTestModel = app.get<Model<CourseTestDocument>>(getModelToken(CourseTest.name));
    const testAttemptModel = app.get<Model<TestAttemptDocument>>(getModelToken(TestAttempt.name));
    const virtualLabModel = app.get<Model<VirtualLabDocument>>(getModelToken(VirtualLab.name));
    const labSubmissionModel = app.get<Model<LabSubmissionDocument>>(
      getModelToken(LabSubmission.name),
    );
    const notificationModel = app.get<Model<NotificationDocument>>(
      getModelToken(Notification.name),
    );
    const auditLogModel = app.get<Model<AuditLogDocument>>(getModelToken(AuditLog.name));

    await Promise.all([
      auditLogModel.deleteMany({}),
      notificationModel.deleteMany({}),
      labSubmissionModel.deleteMany({}),
      virtualLabModel.deleteMany({}),
      testAttemptModel.deleteMany({}),
      courseTestModel.deleteMany({}),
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
      firstName: 'Platforma',
      lastName: 'Administratori',
      email: adminEmail,
      password: adminPassword,
      roles: [Role.Admin],
      isSystemAdmin: true,
    });
    const teacher = await usersService.createUser({
      firstName: 'Fizika',
      lastName: 'O‘qituvchisi',
      email: 'teacher@inklusteam.uz',
      password,
      roles: [Role.Teacher],
    });
    const student = await usersService.createUser({
      firstName: 'Talaba',
      lastName: 'Namuna',
      email: 'student@inklusteam.uz',
      password,
      roles: [Role.Student],
    });
    const course = await courseModel.create({
      title: 'Ikkinchi semestr fizika modullari',
      slug: 'ikkinchi-semestr-fizika-modullari',
      description:
        '16-30 mavzular bo‘yicha virtual laboratoriya, STEAM topshiriq, inkluziv moslashtirish va qisqa monitoringga tayangan fizika kursi.',
      tags: ['fizika', 'virtual-laboratoriya', 'inkluziv-ta’lim', 'steam'],
      difficultyLevel: 'intermediate',
      estimatedDurationMinutes: 900,
      mediaType: 'mixed',
      locale: 'uz',
      teacherId: teacher._id,
      assignedTeacherIds: [teacher._id],
      publishStatus: PublishStatus.Published,
      publishedAt: new Date(),
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    let courseModule: CourseModuleEntityDocument | null = null;
    let lesson: LessonDocument | null = null;
    let microLesson1: MicroLessonDocument | null = null;
    let microLesson2: MicroLessonDocument | null = null;

    for (const [index, topic] of physicsTopics.entries()) {
      const moduleDoc = await moduleModel.create({
        courseId: course._id,
        title: `${topic.number}. ${topic.title}`,
        subject: 'Fizika',
        description: topic.description,
        content: [
          `${topic.title} mavzusi nazariya, STEAM faoliyati, virtual laboratoriya va inkluziv moslashtirish bilan o‘rganiladi.`,
          'Har bir 5-10 daqiqalik segmentda vaqt, urinish, xato, yordamdan foydalanish va refleksiya qayd qilinadi.',
          'AI tavsiyalari faqat draft hisoblanadi; yakuniy baho o‘qituvchi tomonidan tasdiqlanadi.',
        ].join('\n\n'),
        homework: 'Mavzu bo‘yicha qisqa refleksiya, bitta hisoblash savoli va moslashtirilgan topshiriq variantini tayyorlang.',
        order: index + 1,
        estimatedDurationMinutes: 60,
        publishStatus: PublishStatus.Published,
        createdBy: teacher._id,
        updatedBy: teacher._id,
      });

      const lessonDoc = await lessonModel.create({
        courseId: course._id,
        moduleId: moduleDoc._id,
        title: `${topic.title}: nazariya va virtual tajriba`,
        description: topic.description,
        content: [
          `Nazariya: ${topic.description}`,
          `STEAM faoliyat: ${topic.title} bo‘yicha hayotiy muammoni model qiling.`,
          `Virtual lab: ${topic.labType} topshirig‘ida parametrlarni o‘zgartirib natijani yozing.`,
          'Inkluziv moslashtirish: yuqori kontrast, yozma ko‘rsatma, kam animatsiya va soddalashtirilgan interfeysdan foydalaning.',
        ].join('\n\n'),
        homework: 'Natijani jadval, grafik yoki audio o‘rnini bosuvchi yozma izoh shaklida topshiring.',
        order: 1,
        tags: ['fizika', topic.labType, 'inkluziv'],
        difficultyLevel: 'intermediate',
        estimatedDurationMinutes: 35,
        mediaType: 'mixed',
        publishStatus: PublishStatus.Published,
        createdBy: teacher._id,
        updatedBy: teacher._id,
      });

      const [firstMicroLesson, secondMicroLesson] = await microLessonModel.create([
        {
          courseId: course._id,
          moduleId: moduleDoc._id,
          lessonId: lessonDoc._id,
          title: `${topic.title} bo‘yicha 5 daqiqalik faollik`,
          description: 'Qisqa nazorat va refleksiya segmenti',
          content: 'Asosiy tushunchani bitta misol, bitta savol va bitta refleksiya bilan mustahkamlang.',
          order: 1,
          estimatedDurationMinutes: 5,
          publishStatus: PublishStatus.Published,
          createdBy: teacher._id,
          updatedBy: teacher._id,
        },
        {
          courseId: course._id,
          moduleId: moduleDoc._id,
          lessonId: lessonDoc._id,
          title: `${topic.title} mikro-quiz`,
          description: 'Qisqa tekshiruv',
          content: 'Mavzu bo‘yicha 3-5 ta savol va o‘z-o‘zini baholash bloki.',
          order: 2,
          estimatedDurationMinutes: 7,
          publishStatus: PublishStatus.Published,
          createdBy: teacher._id,
          updatedBy: teacher._id,
        },
      ]);

      if (index === 0) {
        courseModule = moduleDoc;
        lesson = lessonDoc;
        microLesson1 = firstMicroLesson;
        microLesson2 = secondMicroLesson;
      }
    }

    if (!courseModule || !lesson || !microLesson1 || !microLesson2) {
      throw new Error('Physics seed modules were not created');
    }

    const virtualLabs: VirtualLabDocument[] = [];

    for (const [index, labSeed] of virtualLabSeeds.entries()) {
      const { testQuestions, ...labPayload } = labSeed;
      const lab = await virtualLabModel.create({
        ...labPayload,
        courseId: course._id,
        isPublished: true,
        createdBy: teacher._id,
        updatedBy: teacher._id,
      });
      const test = await courseTestModel.create({
        courseId: course._id,
        labId: lab._id,
        teacherId: teacher._id,
        title: `${index + 1}. ${labSeed.title} testi`,
        description: `${labSeed.title} laboratoriyasi bo‘yicha nazorat savollari.`,
        durationMinutes: 10,
        attemptsLimit: 2,
        showCorrectAnswers: true,
        shuffleQuestions: false,
        shuffleOptions: false,
        isPublished: true,
        aiGenerated: false,
        questions: testQuestions.map((question, questionIndex) => ({
          ...question,
          order: questionIndex + 1,
        })),
        createdBy: teacher._id,
        updatedBy: teacher._id,
      });

      lab.linkedTestId = test._id as Types.ObjectId;
      await lab.save();
      virtualLabs.push(lab);
    }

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
      originalName: 'om-qonuni-qollanma.txt',
      safeFileName: 'om-qonuni-qollanma.txt',
      extension: '.txt',
      mimeType: 'text/plain',
      size: 58,
      storageKey: 'materials/om-qonuni-qollanma.txt',
      url: `${baseUrl}/uploads/materials/om-qonuni-qollanma.txt`,
      storageDriver: 'local',
      uploadedBy: teacher._id,
      relatedType: 'material',
      relatedId: lesson._id.toString(),
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    await materialModel.create({
      title: 'Om qonuni virtual laboratoriya qo‘llanmasi',
      description: 'Kuchlanish, tok kuchi va qarshilikni o‘lchash uchun qisqa ko‘rsatma',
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
      title: 'Fizika bo‘yicha AI yordam',
      contextType: AiChatContextType.StudentAssistant,
      subject: 'Om qonuni',
      lastMessageAt: new Date(),
      createdBy: student._id,
      updatedBy: student._id,
    });

    await aiMessageModel.create([
      {
        chatId: aiChat._id,
        userId: student._id,
        role: AiMessageRole.User,
        content: 'Om qonunini sodda misol bilan tushuntirib bering.',
        createdBy: student._id,
        updatedBy: student._id,
      },
      {
        chatId: aiChat._id,
        userId: student._id,
        role: AiMessageRole.Assistant,
        content: 'Om qonuniga ko‘ra qarshilik o‘zgarmasa, kuchlanish oshsa tok kuchi ham mutanosib oshadi.',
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
      title: 'Om qonuni bo‘yicha interaktiv mashq',
      description: 'Virtual fizika laboratoriyasi metadata namunasi',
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
      title: 'Virtual laboratoriyada moslashtirish qarori',
      description: 'Om qonuni tajribasini inklyuziv moslashtirish bo‘yicha mini ssenariy',
      courseId: course._id,
      lessonId: lesson._id,
      tags: ['fizika', 'virtual-lab', 'inkluziv'],
      isPublished: true,
      passingScore: 5,
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    const startNode = await scenarioNodeModel.create({
      scenarioId: scenario._id,
      title: 'Boshlanish',
      content: 'O‘quvchi Om qonuni grafigida tok va kuchlanish bog‘lanishini chalkashtirdi. Qanday yordam berasiz?',
      nodeType: ScenarioNodeType.Start,
      order: 1,
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });
    const endNode = await scenarioNodeModel.create({
      scenarioId: scenario._id,
      title: 'Yakun',
      content: 'O‘quvchi jadval, grafik va qisqa izoh orqali bog‘lanishni tushuntirdi.',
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
      label: 'Jadval va yuqori kontrast grafik bilan tushuntiraman',
      nextNodeId: endNode._id,
      scoreDelta: 7,
      recommendation: 'Tok-kuchlanish jadvali, grafik va formula bir xil ma’noni berishini bosqichma-bosqich ko‘rsating.',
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
      finalFeedback: 'Siz moslashtirilgan ko‘rsatma orqali maqbul qaror qabul qildingiz.',
      recommendations: ['O‘quvchining javobini yana bir 5 daqiqalik segment bilan mustahkamlang.'],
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
      title: 'Muhim formula',
      body: 'Om qonuni: I = U / R. Qarshilik o‘zgarmasa, kuchlanish oshishi tok kuchini oshiradi.',
      courseId: course._id.toString(),
      lessonId: lesson._id.toString(),
      pinned: true,
      tags: ['formula'],
      createdBy: student._id,
      updatedBy: student._id,
    });

    const assignment = await assignmentModel.create({
      title: 'Om qonuni virtual laboratoriya hisoboti',
      description: 'Kuchlanish va tok kuchi jadvalini to‘ldirib, grafik hamda qisqa xulosa yozing.',
      courseId: course._id,
      moduleId: courseModule._id,
      lessonId: lesson._id,
      teacherId: teacher._id,
      dueAt: new Date(Date.now() + 3 * 86_400_000),
      maxScore: 100,
      rubric: [{ title: 'Aniqlik', description: 'O‘lchov jadvali, grafik va xulosa dalil bilan asoslanishi kerak', weight: 70 }],
      allowedSubmissionTypes: ['text'],
      isPublished: true,
      createdBy: teacher._id,
      updatedBy: teacher._id,
    });

    await submissionModel.create({
      assignmentId: assignment._id,
      studentId: student._id,
      textContent: 'Kuchlanish 2 V dan 4 V ga oshirilganda tok kuchi ham mutanosib oshdi. Grafik to‘g‘ri chiziqqa yaqin.',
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
        message: 'Om qonuni virtual laboratoriya qo‘llanmasi yuklandi',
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
