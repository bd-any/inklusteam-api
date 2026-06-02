import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';
import { PublishStatus } from '../../../common/enums/publish-status.enum';

export type LessonDocument = HydratedDocument<Lesson>;

@Schema({
  collection: 'lessons',
  timestamps: true,
  versionKey: false,
})
export class Lesson extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: true })
  courseId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'CourseModuleEntity', required: true })
  moduleId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: false })
  description?: string;

  @Prop({ required: false })
  content?: string;

  @Prop({ required: false })
  homework?: string;

  @Prop({ required: true })
  order!: number;

  @Prop({ type: [String], default: [] })
  tags!: string[];

  @Prop({ required: false })
  difficultyLevel?: string;

  @Prop({ required: false, default: 0 })
  estimatedDurationMinutes?: number;

  @Prop({ required: false })
  mediaType?: string;

  @Prop({ enum: Object.values(PublishStatus), default: PublishStatus.Draft })
  publishStatus!: PublishStatus;

  @Prop({ default: false })
  aiGenerated!: boolean;
}

export const LessonSchema = SchemaFactory.createForClass(Lesson);
LessonSchema.index({ moduleId: 1, order: 1 });
