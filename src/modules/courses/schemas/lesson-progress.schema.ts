import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type LessonProgressDocument = HydratedDocument<LessonProgress>;

export enum LessonProgressStatus {
  NotStarted = 'not_started',
  InProgress = 'in_progress',
  Completed = 'completed',
}

@Schema({
  collection: 'lesson_progress',
  timestamps: true,
  versionKey: false,
})
export class LessonProgress extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: true })
  courseId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'CourseModuleEntity', required: true })
  moduleId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Lesson', required: true })
  lessonId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'MicroLesson', required: false })
  microLessonId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ enum: Object.values(LessonProgressStatus), default: LessonProgressStatus.NotStarted })
  status!: LessonProgressStatus;

  @Prop({ default: 0 })
  progressPercent!: number;

  @Prop({ default: 0 })
  timeSpentSeconds!: number;

  @Prop({ default: Date.now })
  lastAccessedAt!: Date;

  @Prop({ required: false })
  completedAt?: Date;
}

export const LessonProgressSchema = SchemaFactory.createForClass(LessonProgress);
LessonProgressSchema.index(
  { studentId: 1, lessonId: 1, microLessonId: 1 },
  { unique: true, sparse: true },
);
