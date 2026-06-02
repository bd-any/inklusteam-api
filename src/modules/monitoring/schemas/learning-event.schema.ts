import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type LearningEventDocument = HydratedDocument<LearningEvent>;

export enum LearningEventType {
  LessonCompleted = 'lesson_completed',
  QuizSubmitted = 'quiz_submitted',
  LabSubmitted = 'lab_submitted',
  Login = 'login',
  WrongAnswer = 'wrong_answer',
}

@Schema({
  collection: 'learning_events',
  timestamps: true,
  versionKey: false,
})
export class LearningEvent extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: false })
  courseId?: Types.ObjectId;

  @Prop({ enum: Object.values(LearningEventType), required: true })
  eventType!: LearningEventType;

  @Prop({ required: false })
  topic?: string;

  @Prop({ required: false })
  score?: number;

  @Prop({ type: Object, default: {} })
  metadata!: Record<string, unknown>;
}

export const LearningEventSchema = SchemaFactory.createForClass(LearningEvent);
LearningEventSchema.index({ studentId: 1, createdAt: -1 });
LearningEventSchema.index({ eventType: 1, topic: 1 });
