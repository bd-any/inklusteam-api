import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { GroupsModule } from '../groups/groups.module';
import { CourseBootstrapService } from './course-bootstrap.service';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';
import { Course, CourseSchema } from './schemas/course.schema';
import {
  CourseModuleEntity,
  CourseModuleEntitySchema,
} from './schemas/course-module.schema';
import { Enrollment, EnrollmentSchema } from './schemas/enrollment.schema';
import { LessonProgress, LessonProgressSchema } from './schemas/lesson-progress.schema';
import { Lesson, LessonSchema } from './schemas/lesson.schema';
import { MicroLesson, MicroLessonSchema } from './schemas/micro-lesson.schema';

@Module({
  imports: [
    AuditModule,
    GroupsModule,
    MongooseModule.forFeature([
      { name: Course.name, schema: CourseSchema },
      { name: CourseModuleEntity.name, schema: CourseModuleEntitySchema },
      { name: Lesson.name, schema: LessonSchema },
      { name: MicroLesson.name, schema: MicroLessonSchema },
      { name: Enrollment.name, schema: EnrollmentSchema },
      { name: LessonProgress.name, schema: LessonProgressSchema },
    ]),
  ],
  controllers: [CoursesController],
  providers: [CoursesService, CourseBootstrapService],
  exports: [CoursesService, MongooseModule],
})
export class CoursesModule {}
