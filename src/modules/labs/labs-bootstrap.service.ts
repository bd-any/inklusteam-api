import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Role } from '../../common/enums/role.enum';
import { PublishStatus } from '../../common/enums/publish-status.enum';
import { Course, CourseDocument } from '../courses/schemas/course.schema';
import { CourseTest, CourseTestDocument } from '../tests/schemas/course-test.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { VirtualLab, VirtualLabDocument } from './schemas/virtual-lab.schema';
import { virtualLabSeeds } from './virtual-labs.seed';

@Injectable()
export class LabsBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(LabsBootstrapService.name);

  constructor(
    @InjectModel(VirtualLab.name)
    private readonly virtualLabModel: Model<VirtualLabDocument>,
    @InjectModel(CourseTest.name)
    private readonly courseTestModel: Model<CourseTestDocument>,
    @InjectModel(Course.name)
    private readonly courseModel: Model<CourseDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  async onApplicationBootstrap() {
    const teacher =
      (await this.userModel.findOne({ roles: Role.Teacher, deletedAt: null }).sort({ createdAt: 1 })) ??
      (await this.userModel.findOne({ roles: Role.Admin, deletedAt: null }).sort({ createdAt: 1 }));
    let course = await this.courseModel.findOne({ deletedAt: null }).sort({ createdAt: 1 });
    let createdLabsCount = 0;
    let linkedTestsCount = 0;

    if (!course && teacher?._id) {
      course = await this.courseModel.create({
        title: 'Virtual fizika laboratoriyalari',
        slug: 'virtual-fizika-laboratoriyalari',
        description:
          'InkluSteam.uz uchun fizikadan 10 ta interaktiv virtual laboratoriya va bog‘langan testlar.',
        tags: ['fizika', 'virtual-laboratoriya'],
        difficultyLevel: 'intermediate',
        estimatedDurationMinutes: 600,
        mediaType: 'interactive',
        locale: 'uz',
        teacherId: teacher._id,
        assignedTeacherIds: [teacher._id],
        publishStatus: PublishStatus.Published,
        publishedAt: new Date(),
        createdBy: teacher._id,
        updatedBy: teacher._id,
      });
    }

    for (const [index, labSeed] of virtualLabSeeds.entries()) {
      const { testQuestions, ...labPayload } = labSeed;
      let lab = await this.virtualLabModel.findOne({ slug: labSeed.slug, deletedAt: null });

      if (!lab) {
        lab = await this.virtualLabModel.create({
          ...labPayload,
          courseId: course?._id,
          isPublished: true,
          createdBy: teacher?._id,
          updatedBy: teacher?._id,
        });
        createdLabsCount += 1;
      } else if (!lab.courseId && course?._id) {
        lab.courseId = course._id as Types.ObjectId;
        lab.updatedBy = teacher?._id as Types.ObjectId | undefined;
        await lab.save();
      }

      if (!course?._id || !teacher?._id) {
        continue;
      }

      let test = await this.courseTestModel.findOne({
        labId: lab._id,
        deletedAt: null,
      });

      if (!test) {
        test = await this.courseTestModel.create({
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
        linkedTestsCount += 1;
      }

      if (!lab.linkedTestId) {
        lab.linkedTestId = test._id as Types.ObjectId;
        lab.updatedBy = teacher._id as Types.ObjectId;
        await lab.save();
      }
    }

    if (createdLabsCount > 0 || linkedTestsCount > 0) {
      this.logger.log(
        `Virtual labs bootstrapped: ${createdLabsCount} labs, ${linkedTestsCount} linked tests`,
      );
    }
  }
}
