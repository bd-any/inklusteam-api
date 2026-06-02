import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type PortfolioItemDocument = HydratedDocument<PortfolioItem>;

export enum PortfolioItemType {
  LabReport = 'lab_report',
  Presentation = 'presentation',
  Poster = 'poster',
  MiniProject = 'mini_project',
}

@Schema({
  collection: 'portfolio_items',
  timestamps: true,
  versionKey: false,
})
export class PortfolioItem extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: false })
  courseId?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ enum: Object.values(PortfolioItemType), required: true })
  itemType!: PortfolioItemType;

  @Prop({ required: false })
  description?: string;

  @Prop({ type: [String], default: [] })
  tags!: string[];

  @Prop({ type: SchemaTypes.ObjectId, ref: 'StoredFile', required: false })
  fileId?: Types.ObjectId;

  @Prop({ required: false })
  fileUrl?: string;

  @Prop({ required: false })
  teacherFeedback?: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: false })
  feedbackBy?: Types.ObjectId;

  @Prop({ required: false })
  feedbackAt?: Date;
}

export const PortfolioItemSchema = SchemaFactory.createForClass(PortfolioItem);
PortfolioItemSchema.index({ studentId: 1, createdAt: -1 });
PortfolioItemSchema.index({ courseId: 1, itemType: 1 });
