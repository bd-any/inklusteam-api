import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Course, CourseDocument } from './schemas/course.schema';

@Injectable()
export class CourseBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(CourseBootstrapService.name);

  constructor(
    @InjectModel(Course.name)
    private readonly courseModel: Model<CourseDocument>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.migrateLegacyCourseLocaleField();
  }

  private async migrateLegacyCourseLocaleField(): Promise<void> {
    const copiedResult = await this.courseModel.collection.updateMany(
      {
        language: { $exists: true },
        locale: { $exists: false },
      },
      [{ $set: { locale: '$language' } }],
    );

    const defaultedResult = await this.courseModel.collection.updateMany(
      {
        locale: { $exists: false },
      },
      {
        $set: { locale: 'uz' },
      },
    );

    const unsetResult = await this.courseModel.collection.updateMany(
      {
        language: { $exists: true },
      },
      {
        $unset: { language: '' },
      },
    );

    const changedCount =
      copiedResult.modifiedCount + defaultedResult.modifiedCount + unsetResult.modifiedCount;

    if (changedCount > 0) {
      this.logger.warn(
        `Migrated legacy course language field to locale. copied=${copiedResult.modifiedCount} defaulted=${defaultedResult.modifiedCount} removedLegacy=${unsetResult.modifiedCount}`,
      );
    }
  }
}
