import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type NotificationDocument = HydratedDocument<Notification>;

export enum NotificationType {
  NewMaterial = 'new_material',
  AssignmentDue = 'assignment_due',
  FeedbackPosted = 'feedback_posted',
  AiRecommendation = 'ai_recommendation',
  CourseUpdate = 'course_update',
  SupportMessage = 'support_message',
  System = 'system',
}

@Schema({
  collection: 'notifications',
  timestamps: true,
  versionKey: false,
})
export class Notification extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ enum: Object.values(NotificationType), required: true })
  type!: NotificationType;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: true, trim: true })
  message!: string;

  @Prop({ type: SchemaTypes.Mixed, required: false, default: {} })
  data?: Record<string, unknown>;

  @Prop({ type: Date, required: false, default: null })
  readAt?: Date;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
