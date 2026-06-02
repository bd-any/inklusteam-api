import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Course, CourseDocument } from '../courses/schemas/course.schema';
import { Enrollment, EnrollmentDocument } from '../courses/schemas/enrollment.schema';
import { LabReport, LabReportDocument } from '../labs/schemas/lab-report.schema';
import { TestAttempt, TestAttemptDocument, TestAttemptStatus } from '../tests/schemas/test-attempt.schema';
import { User, UserDocument } from '../users/schemas/user.schema';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectModel(Course.name)
    private readonly courseModel: Model<CourseDocument>,
    @InjectModel(Enrollment.name)
    private readonly enrollmentModel: Model<EnrollmentDocument>,
    @InjectModel(TestAttempt.name)
    private readonly testAttemptModel: Model<TestAttemptDocument>,
    @InjectModel(LabReport.name)
    private readonly labReportModel: Model<LabReportDocument>,
  ) {}

  async overview() {
    const [
      usersCount,
      coursesCount,
      enrollmentsCount,
      completedAttemptsCount,
      labReportsCount,
    ] = await Promise.all([
      this.userModel.countDocuments({ deletedAt: null }),
      this.courseModel.countDocuments({ deletedAt: null }),
      this.enrollmentModel.countDocuments({ deletedAt: null }),
      this.testAttemptModel.countDocuments({
        deletedAt: null,
        status: TestAttemptStatus.Completed,
      }),
      this.labReportModel.countDocuments({ deletedAt: null }),
    ]);

    return {
      usersCount,
      coursesCount,
      enrollmentsCount,
      completedAttemptsCount,
      labReportsCount,
      privacy: 'Reports use aggregate counts only unless a role-specific report explicitly requires student records.',
      exports: {
        csvReady: false,
        xlsxReady: false,
      },
    };
  }

  exportPlaceholder(format: 'csv' | 'xlsx') {
    return {
      format,
      ready: false,
      message: `${format.toUpperCase()} eksport endpointi integratsiya uchun ajratilgan.`,
    };
  }
}
