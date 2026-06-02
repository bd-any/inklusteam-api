import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Course, CourseSchema } from '../courses/schemas/course.schema';
import {
  CourseModuleEntity,
  CourseModuleEntitySchema,
} from '../courses/schemas/course-module.schema';
import { Enrollment, EnrollmentSchema } from '../courses/schemas/enrollment.schema';
import { LessonProgress, LessonProgressSchema } from '../courses/schemas/lesson-progress.schema';
import { Lesson, LessonSchema } from '../courses/schemas/lesson.schema';
import { Group, GroupSchema } from '../groups/schemas/group.schema';
import { CourseTest, CourseTestSchema } from '../tests/schemas/course-test.schema';
import { TestAttempt, TestAttemptSchema } from '../tests/schemas/test-attempt.schema';
import { User, UserSchema } from '../users/schemas/user.schema';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Group.name, schema: GroupSchema },
      { name: Course.name, schema: CourseSchema },
      { name: CourseModuleEntity.name, schema: CourseModuleEntitySchema },
      { name: Lesson.name, schema: LessonSchema },
      { name: Enrollment.name, schema: EnrollmentSchema },
      { name: LessonProgress.name, schema: LessonProgressSchema },
      { name: CourseTest.name, schema: CourseTestSchema },
      { name: TestAttempt.name, schema: TestAttemptSchema },
    ]),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
