import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type StoredFileDocument = HydratedDocument<StoredFile>;

@Schema({
  collection: 'files',
  timestamps: true,
  versionKey: false,
})
export class StoredFile extends BaseSchema {
  @Prop({ required: true })
  originalName!: string;

  @Prop({ required: true })
  safeFileName!: string;

  @Prop({ required: true })
  extension!: string;

  @Prop({ required: true })
  mimeType!: string;

  @Prop({ required: true })
  size!: number;

  @Prop({ required: true })
  storageKey!: string;

  @Prop({ required: true })
  url!: string;

  @Prop({ required: true })
  storageDriver!: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  uploadedBy!: Types.ObjectId;

  @Prop({ required: false })
  relatedType?: string;

  @Prop({ required: false })
  relatedId?: string;
}

export const StoredFileSchema = SchemaFactory.createForClass(StoredFile);
StoredFileSchema.index({ uploadedBy: 1, createdAt: -1 });
StoredFileSchema.index({ relatedType: 1, relatedId: 1 });
