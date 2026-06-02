import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type NoteDocument = HydratedDocument<Note>;

@Schema({
  collection: 'notes',
  timestamps: true,
  versionKey: false,
})
export class Note extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: true })
  body!: string;

  @Prop({ required: false })
  courseId?: string;

  @Prop({ required: false })
  moduleId?: string;

  @Prop({ required: false })
  lessonId?: string;

  @Prop({ required: false })
  voiceNoteUrl?: string;

  @Prop({ required: false })
  voiceNoteDurationSeconds?: number;

  @Prop({ default: false })
  pinned!: boolean;

  @Prop({ type: [String], default: [] })
  tags!: string[];
}

export const NoteSchema = SchemaFactory.createForClass(Note);
NoteSchema.index({ userId: 1, pinned: -1, updatedAt: -1 });
NoteSchema.index({ title: 'text', body: 'text' });
