import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';
import { Role } from '../../../common/enums/role.enum';

export type SupportMessageDocument = HydratedDocument<SupportMessage>;

@Schema({
  collection: 'support_messages',
  timestamps: true,
  versionKey: false,
})
export class SupportMessage extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'SupportConversation', required: true })
  conversationId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  senderId!: Types.ObjectId;

  @Prop({ enum: Object.values(Role), required: true })
  senderRole!: Role;

  @Prop({ required: false, trim: true, default: '' })
  content?: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'StoredFile', required: false })
  attachmentFileId?: Types.ObjectId;

  @Prop({ required: false })
  attachmentUrl?: string;

  @Prop({ required: false, trim: true })
  attachmentName?: string;

  @Prop({ required: false, trim: true })
  attachmentMimeType?: string;

  @Prop({ required: false })
  attachmentSize?: number;

  @Prop({ required: false, default: false })
  attachmentPreviewable?: boolean;

  @Prop({ required: false })
  readAt?: Date;
}

export const SupportMessageSchema = SchemaFactory.createForClass(SupportMessage);
SupportMessageSchema.index({ conversationId: 1, createdAt: 1 });
