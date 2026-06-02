import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { FilesModule } from '../files/files.module';
import { LabsController } from './labs.controller';
import { LabsService } from './labs.service';
import { LabReport, LabReportSchema } from './schemas/lab-report.schema';

@Module({
  imports: [
    AuditModule,
    FilesModule,
    MongooseModule.forFeature([{ name: LabReport.name, schema: LabReportSchema }]),
  ],
  controllers: [LabsController],
  providers: [LabsService],
  exports: [LabsService, MongooseModule],
})
export class LabsModule {}
