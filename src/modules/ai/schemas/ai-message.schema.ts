import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type AiMessageDocument = HydratedDocument<AiMessage>;

export enum AiMessageRole {
  User = 'user',
  Assistant = 'assistant',
  System = 'system',
}

@Schema({
  collection: 'ai_messages',
  timestamps: true,
  versionKey: false,
})
export class AiMessage extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'AiChat', required: true })
  chatId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ enum: Object.values(AiMessageRole), required: true })
  role!: AiMessageRole;

  @Prop({ required: true })
  content!: string;

  @Prop({ required: false })
  promptTemplate?: string;

  @Prop({ required: false })
  model?: string;

  @Prop({ required: false })
  provider?: string;

  @Prop({ default: 0 })
  promptTokens!: number;

  @Prop({ default: 0 })
  candidateTokens!: number;

  @Prop({ default: 0 })
  totalTokens!: number;

  @Prop({ default: 'approved' })
  moderationStatus!: string;

  @Prop({ required: false })
  error?: string;
}

export const AiMessageSchema = SchemaFactory.createForClass(AiMessage);
AiMessageSchema.index({ chatId: 1, createdAt: 1 });
