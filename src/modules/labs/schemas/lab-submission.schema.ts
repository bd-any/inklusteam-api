import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type LabSubmissionDocument = HydratedDocument<LabSubmission>;

export enum LabSubmissionStatus {
  InProgress = 'in_progress',
  Submitted = 'submitted',
  Reviewed = 'reviewed',
  NeedsRevision = 'needs_revision',
}

@Schema({
  collection: 'lab_submissions',
  timestamps: true,
  versionKey: false,
})
export class LabSubmission extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'VirtualLab', required: true })
  labId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Group', required: false })
  groupId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.Mixed, default: {} })
  inputValues!: Record<string, unknown>;

  @Prop({ type: SchemaTypes.Mixed, default: {} })
  calculatedValues!: Record<string, unknown>;

  @Prop({ type: SchemaTypes.Mixed, default: [] })
  resultTable!: unknown[];

  @Prop({ required: false, trim: true })
  conclusion?: string;

  @Prop({
    enum: Object.values(LabSubmissionStatus),
    default: LabSubmissionStatus.InProgress,
  })
  status!: LabSubmissionStatus;

  @Prop({ required: false, trim: true })
  teacherComment?: string;

  @Prop({ required: false, min: 0, max: 100 })
  score?: number;

  @Prop({ required: false })
  submittedAt?: Date;

  @Prop({ required: false })
  checkedAt?: Date;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: false })
  reviewedBy?: Types.ObjectId;
}

export const LabSubmissionSchema = SchemaFactory.createForClass(LabSubmission);
LabSubmissionSchema.index({ labId: 1, studentId: 1, createdAt: -1 });
LabSubmissionSchema.index({ studentId: 1, status: 1, createdAt: -1 });
LabSubmissionSchema.index({ labId: 1, status: 1, createdAt: -1 });
