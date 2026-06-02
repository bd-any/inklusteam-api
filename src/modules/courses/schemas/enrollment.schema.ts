import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type EnrollmentDocument = HydratedDocument<Enrollment>;

export enum EnrollmentStatus {
  Active = 'active',
  Completed = 'completed',
  Dropped = 'dropped',
}

@Schema({
  collection: 'enrollments',
  timestamps: true,
  versionKey: false,
})
export class Enrollment extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: true })
  courseId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ enum: Object.values(EnrollmentStatus), default: EnrollmentStatus.Active })
  status!: EnrollmentStatus;

  @Prop({ default: 0 })
  progressPercent!: number;

  @Prop({ default: 0 })
  completedLessonsCount!: number;

  @Prop({ default: 0 })
  completedMicroLessonsCount!: number;

  @Prop({ default: Date.now })
  enrolledAt!: Date;

  @Prop({ default: Date.now })
  lastActivityAt!: Date;
}

export const EnrollmentSchema = SchemaFactory.createForClass(Enrollment);
EnrollmentSchema.index({ courseId: 1, studentId: 1 }, { unique: true });
EnrollmentSchema.index({ studentId: 1, status: 1 });
