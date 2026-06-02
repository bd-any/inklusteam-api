import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';
import { Role } from '../../../common/enums/role.enum';

export type SupportConversationDocument = HydratedDocument<SupportConversation>;

@Schema({
  collection: 'support_conversations',
  timestamps: true,
  versionKey: false,
})
export class SupportConversation extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  teacherId!: Types.ObjectId;

  @Prop({ enum: Object.values(Role), required: false })
  teacherRole?: Role;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ enum: Object.values(Role), required: false })
  studentRole?: Role;

  @Prop({ default: Date.now })
  lastMessageAt!: Date;

  @Prop({ required: false, trim: true })
  lastMessagePreview?: string;
}

export const SupportConversationSchema = SchemaFactory.createForClass(SupportConversation);
SupportConversationSchema.index({ teacherId: 1, studentId: 1 }, { unique: true });
SupportConversationSchema.index({ teacherId: 1, lastMessageAt: -1 });
SupportConversationSchema.index({ studentId: 1, lastMessageAt: -1 });
