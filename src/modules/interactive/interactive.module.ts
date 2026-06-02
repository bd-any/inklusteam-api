import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { FilesModule } from '../files/files.module';
import { InteractiveController } from './interactive.controller';
import { InteractiveService } from './interactive.service';
import {
  InteractiveAttempt,
  InteractiveAttemptSchema,
} from './schemas/interactive-attempt.schema';
import {
  InteractivePackage,
  InteractivePackageSchema,
} from './schemas/interactive-package.schema';
import {
  InteractiveResult,
  InteractiveResultSchema,
} from './schemas/interactive-result.schema';

@Module({
  imports: [
    ConfigModule,
    AuditModule,
    FilesModule,
    MongooseModule.forFeature([
      { name: InteractivePackage.name, schema: InteractivePackageSchema },
      { name: InteractiveAttempt.name, schema: InteractiveAttemptSchema },
      { name: InteractiveResult.name, schema: InteractiveResultSchema },
    ]),
  ],
  controllers: [InteractiveController],
  providers: [InteractiveService],
})
export class InteractiveModule {}
