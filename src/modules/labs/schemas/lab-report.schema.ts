import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type LabReportDocument = HydratedDocument<LabReport>;

export enum LabReportStatus {
  Submitted = 'submitted',
  Reviewed = 'reviewed',
  NeedsRevision = 'needs_revision',
}

@Schema({
  collection: 'lab_reports',
  timestamps: true,
  versionKey: false,
})
export class LabReport extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: false })
  courseId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: true, trim: true })
  labType!: string;

  @Prop({ required: false })
  hypothesis?: string;

  @Prop({ required: false })
  notes?: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'StoredFile', required: false })
  fileId?: Types.ObjectId;

  @Prop({ required: false })
  fileUrl?: string;

  @Prop({ enum: Object.values(LabReportStatus), default: LabReportStatus.Submitted })
  status!: LabReportStatus;

  @Prop({ type: Object, default: {} })
  aiPrecheck!: Record<string, unknown>;

  @Prop({ required: false })
  teacherFeedback?: string;

  @Prop({ required: false, min: 0, max: 100 })
  score?: number;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: false })
  reviewedBy?: Types.ObjectId;

  @Prop({ required: false })
  reviewedAt?: Date;
}

export const LabReportSchema = SchemaFactory.createForClass(LabReport);
LabReportSchema.index({ studentId: 1, createdAt: -1 });
LabReportSchema.index({ courseId: 1, status: 1 });
