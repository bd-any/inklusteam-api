import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AuditService } from '../audit/audit.service';
import { Course, CourseDocument } from '../courses/schemas/course.schema';
import {
  CourseModuleEntity,
  CourseModuleEntityDocument,
} from '../courses/schemas/course-module.schema';
import { Lesson, LessonDocument } from '../courses/schemas/lesson.schema';
import { Group, GroupDocument } from '../groups/schemas/group.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { Role } from '../../common/enums/role.enum';

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectModel(Course.name)
    private readonly courseModel: Model<CourseDocument>,
    @InjectModel(CourseModuleEntity.name)
    private readonly moduleModel: Model<CourseModuleEntityDocument>,
    @InjectModel(Lesson.name)
    private readonly lessonModel: Model<LessonDocument>,
    @InjectModel(Group.name)
    private readonly groupModel: Model<GroupDocument>,
    private readonly auditService: AuditService,
  ) {}

  async getOverview() {
    const [users, coursesCount, groupsCount, lessonsCount, aiGeneratedCourses, aiGeneratedModules, aiGeneratedLessons] = await Promise.all([
      this.userModel.find({ deletedAt: null }).lean(),
      this.courseModel.countDocuments({ deletedAt: null }),
      this.groupModel.countDocuments({ deletedAt: null }),
      this.lessonModel.countDocuments({ deletedAt: null }),
      this.courseModel.countDocuments({ deletedAt: null, aiGenerated: true }),
      this.moduleModel.countDocuments({ deletedAt: null, aiGenerated: true }),
      this.lessonModel.countDocuments({ deletedAt: null, aiGenerated: true }),
    ]);

    return {
      totalUsers: users.length,
      teachersCount: users.filter((user) => user.roles.includes(Role.Teacher)).length,
      studentsCount: users.filter((user) => user.roles.includes(Role.Student)).length,
      groupsCount,
      coursesCount,
      lessonsCount,
      aiGeneratedLessonsCount: aiGeneratedCourses + aiGeneratedModules + aiGeneratedLessons,
    };
  }

  async getAuditLogs(limit = 100) {
    const items = await this.auditService.findRecent(limit);
    return {
      items,
      meta: {
        limit: Math.max(1, Math.min(limit, 500)),
      },
    };
  }
}
