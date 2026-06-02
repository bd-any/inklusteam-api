import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';
import { PublishStatus } from '../../../common/enums/publish-status.enum';

export type CourseModuleEntityDocument = HydratedDocument<CourseModuleEntity>;

@Schema({
  collection: 'modules',
  timestamps: true,
  versionKey: false,
})
export class CourseModuleEntity extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: true })
  courseId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: false, trim: true })
  subject?: string;

  @Prop({ required: false })
  description?: string;

  @Prop({ required: false })
  content?: string;

  @Prop({ required: false })
  homework?: string;

  @Prop({ required: true })
  order!: number;

  @Prop({ required: false, default: 0 })
  estimatedDurationMinutes?: number;

  @Prop({ enum: Object.values(PublishStatus), default: PublishStatus.Draft })
  publishStatus!: PublishStatus;

  @Prop({ default: false })
  aiGenerated!: boolean;
}

export const CourseModuleEntitySchema = SchemaFactory.createForClass(CourseModuleEntity);
CourseModuleEntitySchema.index({ courseId: 1, order: 1 });
