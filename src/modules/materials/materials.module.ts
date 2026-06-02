import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { CoursesModule } from '../courses/courses.module';
import { FilesModule } from '../files/files.module';
import { GroupsModule } from '../groups/groups.module';
import { NotificationsModule } from '../notifications/notifications.module';
import {
  CourseModuleEntity,
  CourseModuleEntitySchema,
} from '../courses/schemas/course-module.schema';
import { Enrollment, EnrollmentSchema } from '../courses/schemas/enrollment.schema';
import { Lesson, LessonSchema } from '../courses/schemas/lesson.schema';
import { MaterialsController } from './materials.controller';
import { MaterialsService } from './materials.service';
import { Material, MaterialSchema } from './schemas/material.schema';

@Module({
  imports: [
    AuditModule,
    CoursesModule,
    FilesModule,
    GroupsModule,
    NotificationsModule,
    MongooseModule.forFeature([
      { name: Material.name, schema: MaterialSchema },
      { name: Lesson.name, schema: LessonSchema },
      { name: CourseModuleEntity.name, schema: CourseModuleEntitySchema },
      { name: Enrollment.name, schema: EnrollmentSchema },
    ]),
  ],
  controllers: [MaterialsController],
  providers: [MaterialsService],
  exports: [MaterialsService, MongooseModule],
})
export class MaterialsModule {}
