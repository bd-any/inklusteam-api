import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MonitoringController } from './monitoring.controller';
import { MonitoringService } from './monitoring.service';
import { AiProfile, AiProfileSchema } from './schemas/ai-profile.schema';
import {
  AiRecommendation,
  AiRecommendationSchema,
} from './schemas/ai-recommendation.schema';
import { LearningEvent, LearningEventSchema } from './schemas/learning-event.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: LearningEvent.name, schema: LearningEventSchema },
      { name: AiProfile.name, schema: AiProfileSchema },
      { name: AiRecommendation.name, schema: AiRecommendationSchema },
    ]),
  ],
  controllers: [MonitoringController],
  providers: [MonitoringService],
  exports: [MonitoringService, MongooseModule],
})
export class MonitoringModule {}
