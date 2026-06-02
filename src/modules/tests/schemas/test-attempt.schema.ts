import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type TestAttemptDocument = HydratedDocument<TestAttempt>;

export enum TestAttemptStatus {
  InProgress = 'in_progress',
  Completed = 'completed',
  Expired = 'expired',
}

@Schema({ _id: false, versionKey: false })
export class TestAnswer {
  @Prop({ type: SchemaTypes.ObjectId, required: true })
  questionId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  selectedOption!: string;

  @Prop({ default: Date.now })
  answeredAt!: Date;
}

export const TestAnswerSchema = SchemaFactory.createForClass(TestAnswer);

@Schema({
  collection: 'test_attempts',
  timestamps: true,
  versionKey: false,
})
export class TestAttempt extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'CourseTest', required: true })
  testId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: true })
  courseId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'CourseModuleEntity', required: false })
  moduleId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ enum: Object.values(TestAttemptStatus), default: TestAttemptStatus.InProgress })
  status!: TestAttemptStatus;

  @Prop({ default: Date.now })
  startedAt!: Date;

  @Prop({ required: true })
  expiresAt!: Date;

  @Prop({ required: false })
  submittedAt?: Date;

  @Prop({ type: [TestAnswerSchema], default: [] })
  answers!: TestAnswer[];

  @Prop({ default: 0 })
  score!: number;

  @Prop({ default: 0 })
  correctAnswersCount!: number;

  @Prop({ default: 0 })
  totalQuestions!: number;

  @Prop({ default: 0 })
  durationSeconds!: number;
}

export const TestAttemptSchema = SchemaFactory.createForClass(TestAttempt);
TestAttemptSchema.index({ testId: 1, studentId: 1, createdAt: -1 });
TestAttemptSchema.index({ studentId: 1, status: 1, deletedAt: 1 });
