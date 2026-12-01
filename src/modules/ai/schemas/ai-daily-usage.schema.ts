import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';

@Schema({ _id: false })
class PendingAiRequest {
  @Prop({ type: SchemaTypes.ObjectId, required: true })
  id!: Types.ObjectId;

  @Prop({ required: true })
  expiresAt!: Date;
}

@Schema({ collection: 'ai_daily_usage', versionKey: false })
export class AiDailyUsage {
  @Prop({ type: SchemaTypes.ObjectId, required: true })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  date!: string;

  @Prop({ required: true })
  expiresAt!: Date;

  @Prop({ default: 0 })
  successful!: number;

  @Prop({ type: [SchemaFactory.createForClass(PendingAiRequest)], default: [] })
  pending!: PendingAiRequest[];
}

export const AiDailyUsageSchema = SchemaFactory.createForClass(AiDailyUsage);
AiDailyUsageSchema.index({ userId: 1, date: 1 }, { unique: true });
AiDailyUsageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
