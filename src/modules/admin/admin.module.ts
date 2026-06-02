import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { Course, CourseSchema } from '../courses/schemas/course.schema';
import {
  CourseModuleEntity,
  CourseModuleEntitySchema,
} from '../courses/schemas/course-module.schema';
import { Lesson, LessonSchema } from '../courses/schemas/lesson.schema';
import { Group, GroupSchema } from '../groups/schemas/group.schema';
import { User, UserSchema } from '../users/schemas/user.schema';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [
    AuditModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Course.name, schema: CourseSchema },
      { name: CourseModuleEntity.name, schema: CourseModuleEntitySchema },
      { name: Lesson.name, schema: LessonSchema },
      { name: Group.name, schema: GroupSchema },
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
