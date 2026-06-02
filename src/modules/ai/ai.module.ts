import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { CoursesModule } from '../courses/courses.module';
import { TestsModule } from '../tests/tests.module';
import { AiController } from './ai.controller';
import { AiProviderService } from './ai-provider.service';
import { AiSafetyService } from './ai-safety.service';
import { AiService } from './ai.service';
import { GeminiService } from './gemini.service';
import { OpenRouterService } from './openrouter.service';
import { PromptTemplatesService } from './prompt-templates.service';
import { AiChat, AiChatSchema } from './schemas/ai-chat.schema';
import { AiMessage, AiMessageSchema } from './schemas/ai-message.schema';

@Module({
  imports: [
    HttpModule,
    AuditModule,
    CoursesModule,
    TestsModule,
    MongooseModule.forFeature([
      { name: AiChat.name, schema: AiChatSchema },
      { name: AiMessage.name, schema: AiMessageSchema },
    ]),
  ],
  controllers: [AiController],
  providers: [
    PromptTemplatesService,
    AiSafetyService,
    OpenRouterService,
    GeminiService,
    AiProviderService,
    AiService,
  ],
  exports: [AiService, PromptTemplatesService],
})
export class AiModule {}
