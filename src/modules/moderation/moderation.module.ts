import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { ModerationController } from './moderation.controller';
import { ModerationService } from './moderation.service';
import { ModerationItem, ModerationItemSchema } from './schemas/moderation-item.schema';

@Module({
  imports: [
    AuditModule,
    MongooseModule.forFeature([
      { name: ModerationItem.name, schema: ModerationItemSchema },
    ]),
  ],
  controllers: [ModerationController],
  providers: [ModerationService],
  exports: [ModerationService, MongooseModule],
})
export class ModerationModule {}
