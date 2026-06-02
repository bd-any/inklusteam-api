import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type ModerationItemDocument = HydratedDocument<ModerationItem>;

export enum ModerationStatus {
  Pending = 'pending',
  Approved = 'approved',
  Rejected = 'rejected',
}

@Schema({
  collection: 'moderation_items',
  timestamps: true,
  versionKey: false,
})
export class ModerationItem extends BaseSchema {
  @Prop({ required: true })
  contentType!: string;

  @Prop({ required: true })
  contentId!: string;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: false })
  reason?: string;

  @Prop({ enum: Object.values(ModerationStatus), default: ModerationStatus.Pending })
  status!: ModerationStatus;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: false })
  reviewedBy?: Types.ObjectId;

  @Prop({ required: false })
  reviewedAt?: Date;

  @Prop({ required: false })
  moderatorNote?: string;
}

export const ModerationItemSchema = SchemaFactory.createForClass(ModerationItem);
ModerationItemSchema.index({ status: 1, createdAt: -1 });
