import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';
import { PublishStatus } from '../../../common/enums/publish-status.enum';

export type MicroLessonDocument = HydratedDocument<MicroLesson>;

@Schema({
  collection: 'micro_lessons',
  timestamps: true,
  versionKey: false,
})
export class MicroLesson extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: true })
  courseId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'CourseModuleEntity', required: true })
  moduleId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Lesson', required: true })
  lessonId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: false })
  description?: string;

  @Prop({ required: false })
  content?: string;

  @Prop({ required: true })
  order!: number;

  @Prop({ required: false, default: 5 })
  estimatedDurationMinutes?: number;

  @Prop({ required: false })
  mediaType?: string;

  @Prop({ default: true })
  isRequired!: boolean;

  @Prop({ enum: Object.values(PublishStatus), default: PublishStatus.Draft })
  publishStatus!: PublishStatus;
}

export const MicroLessonSchema = SchemaFactory.createForClass(MicroLesson);
MicroLessonSchema.index({ lessonId: 1, order: 1 });
