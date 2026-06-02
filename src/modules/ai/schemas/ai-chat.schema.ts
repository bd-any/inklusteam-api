import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type AiChatDocument = HydratedDocument<AiChat>;

export enum AiChatContextType {
  StudentAssistant = 'student_assistant',
  TeacherHelper = 'teacher_helper',
}

@Schema({
  collection: 'ai_chats',
  timestamps: true,
  versionKey: false,
})
export class AiChat extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  title!: string;

  @Prop({ enum: Object.values(AiChatContextType), default: AiChatContextType.StudentAssistant })
  contextType!: AiChatContextType;

  @Prop({ required: false })
  subject?: string;

  @Prop({ default: false })
  archived!: boolean;

  @Prop({ default: Date.now })
  lastMessageAt!: Date;
}

export const AiChatSchema = SchemaFactory.createForClass(AiChat);
AiChatSchema.index({ userId: 1, lastMessageAt: -1 });
