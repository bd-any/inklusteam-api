import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { CoursesModule } from '../courses/courses.module';
import { GroupsModule } from '../groups/groups.module';
import { CourseTest, CourseTestSchema } from './schemas/course-test.schema';
import { TestAttempt, TestAttemptSchema } from './schemas/test-attempt.schema';
import { TestsController } from './tests.controller';
import { TestsService } from './tests.service';

@Module({
  imports: [
    AuditModule,
    CoursesModule,
    GroupsModule,
    MongooseModule.forFeature([
      { name: CourseTest.name, schema: CourseTestSchema },
      { name: TestAttempt.name, schema: TestAttemptSchema },
    ]),
  ],
  controllers: [TestsController],
  providers: [TestsService],
  exports: [TestsService, MongooseModule],
})
export class TestsModule {}
