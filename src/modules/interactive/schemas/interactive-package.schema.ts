import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type InteractivePackageDocument = HydratedDocument<InteractivePackage>;

export enum InteractivePackageType {
  H5P = 'h5p',
  Scorm = 'scorm',
  Generic = 'generic',
}

@Schema({
  collection: 'interactive_packages',
  timestamps: true,
  versionKey: false,
})
export class InteractivePackage extends BaseSchema {
  @Prop({ required: true })
  title!: string;

  @Prop({ required: false })
  description?: string;

  @Prop({ enum: Object.values(InteractivePackageType), required: true })
  packageType!: InteractivePackageType;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'StoredFile', required: true })
  fileId!: Types.ObjectId;

  @Prop({ required: true })
  fileUrl!: string;

  @Prop({ required: true })
  storagePath!: string;

  @Prop({ required: false })
  version?: string;

  @Prop({ type: SchemaTypes.Mixed, default: {} })
  metadata!: Record<string, unknown>;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Lesson', required: false })
  lessonId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'CourseModuleEntity', required: false })
  moduleId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  uploadedBy!: Types.ObjectId;
}

export const InteractivePackageSchema = SchemaFactory.createForClass(InteractivePackage);
InteractivePackageSchema.index({ lessonId: 1, packageType: 1 });
