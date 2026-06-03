import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { Course, CourseSchema } from '../courses/schemas/course.schema';
import { FilesModule } from '../files/files.module';
import { CourseTest, CourseTestSchema } from '../tests/schemas/course-test.schema';
import { User, UserSchema } from '../users/schemas/user.schema';
import { LabsBootstrapService } from './labs-bootstrap.service';
import { LabsController } from './labs.controller';
import { LabsService } from './labs.service';
import { LabSubmission, LabSubmissionSchema } from './schemas/lab-submission.schema';
import { LabReport, LabReportSchema } from './schemas/lab-report.schema';
import { VirtualLab, VirtualLabSchema } from './schemas/virtual-lab.schema';

@Module({
  imports: [
    AuditModule,
    FilesModule,
    MongooseModule.forFeature([
      { name: LabReport.name, schema: LabReportSchema },
      { name: VirtualLab.name, schema: VirtualLabSchema },
      { name: LabSubmission.name, schema: LabSubmissionSchema },
      { name: CourseTest.name, schema: CourseTestSchema },
      { name: Course.name, schema: CourseSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [LabsController],
  providers: [LabsService, LabsBootstrapService],
  exports: [LabsService, MongooseModule],
})
export class LabsModule {}
