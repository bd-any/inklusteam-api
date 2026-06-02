import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { MaterialVisibility } from '../../../common/enums/material-visibility.enum';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type MaterialDocument = HydratedDocument<Material>;

@Schema({
  collection: 'materials',
  timestamps: true,
  versionKey: false,
})
export class Material extends BaseSchema {
  @Prop({ required: true })
  title!: string;

  @Prop({ required: false })
  description?: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'StoredFile', required: true })
  fileId!: Types.ObjectId;

  @Prop({ required: true })
  fileUrl!: string;

  @Prop({ required: true })
  storagePath!: string;

  @Prop({ required: true })
  fileType!: string;

  @Prop({ required: true })
  fileSize!: number;

  @Prop({ required: true })
  mimeType!: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Lesson', required: false })
  lessonId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'CourseModuleEntity', required: false })
  moduleId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  uploadedBy!: Types.ObjectId;

  @Prop({
    enum: Object.values(MaterialVisibility),
    default: MaterialVisibility.EnrolledStudents,
  })
  visibility!: MaterialVisibility;

  @Prop({ default: true })
  downloadable!: boolean;

  @Prop({ default: true })
  previewable!: boolean;

  @Prop({ default: 1 })
  order!: number;

  @Prop({ default: 0 })
  viewCount!: number;

  @Prop({ default: 0 })
  downloadCount!: number;
}

export const MaterialSchema = SchemaFactory.createForClass(Material);
MaterialSchema.index({ lessonId: 1, order: 1 });
MaterialSchema.index({ moduleId: 1, order: 1 });
