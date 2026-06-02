import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type SubmissionDocument = HydratedDocument<Submission>;

export enum SubmissionStatus {
  Draft = 'draft',
  Submitted = 'submitted',
  Reviewed = 'reviewed',
  Returned = 'returned',
}

@Schema({
  collection: 'submissions',
  timestamps: true,
  versionKey: false,
})
export class Submission extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Assignment', required: true })
  assignmentId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ required: false })
  textContent?: string;

  @Prop({ type: [String], default: [] })
  links!: string[];

  @Prop({ type: [SchemaTypes.ObjectId], ref: 'StoredFile', default: [] })
  fileIds!: Types.ObjectId[];

  @Prop({ enum: Object.values(SubmissionStatus), default: SubmissionStatus.Draft })
  status!: SubmissionStatus;

  @Prop({ required: false })
  teacherFeedback?: string;

  @Prop({ required: false })
  score?: number;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: false })
  reviewedBy?: Types.ObjectId;

  @Prop({ required: false })
  reviewedAt?: Date;

  @Prop({ required: false })
  submittedAt?: Date;
}

export const SubmissionSchema = SchemaFactory.createForClass(Submission);
SubmissionSchema.index({ assignmentId: 1, studentId: 1 }, { unique: true });
