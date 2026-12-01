import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { CoursesModule } from '../courses/courses.module';
import { TestsModule } from '../tests/tests.module';
import { AiController } from './ai.controller';
import { AiProviderService } from './ai-provider.service';
import { AiDailyUsageService } from './ai-daily-usage.service';
import { AiSafetyService } from './ai-safety.service';
import { AiService } from './ai.service';
import { OpenAiService } from './openai.service';
import { PromptTemplatesService } from './prompt-templates.service';
import { AiChat, AiChatSchema } from './schemas/ai-chat.schema';
import { AiDailyUsage, AiDailyUsageSchema } from './schemas/ai-daily-usage.schema';
import { AiMessage, AiMessageSchema } from './schemas/ai-message.schema';

@Module({
  imports: [
    AuditModule,
    CoursesModule,
    TestsModule,
    MongooseModule.forFeature([
      { name: AiChat.name, schema: AiChatSchema },
      { name: AiMessage.name, schema: AiMessageSchema },
      { name: AiDailyUsage.name, schema: AiDailyUsageSchema },
    ]),
  ],
  controllers: [AiController],
  providers: [
    PromptTemplatesService,
    AiSafetyService,
    OpenAiService,
    AiProviderService,
    AiDailyUsageService,
    AiService,
  ],
  exports: [AiService, PromptTemplatesService],
})
export class AiModule {}
