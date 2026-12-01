import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';
import { PublishStatus } from '../../../common/enums/publish-status.enum';

export type CourseDocument = HydratedDocument<Course>;

@Schema({
  collection: 'courses',
  timestamps: true,
  versionKey: false,
})
export class Course extends BaseSchema {
  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: true, unique: true, trim: true, lowercase: true })
  slug!: string;

  @Prop({ required: true })
  description!: string;

  @Prop({ type: [String], default: [] })
  tags!: string[];

  @Prop({ required: false })
  difficultyLevel?: string;

  @Prop({ required: false, default: 0 })
  estimatedDurationMinutes?: number;

  @Prop({ required: false })
  mediaType?: string;

  @Prop({ default: 'uz' })
  locale!: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  teacherId!: Types.ObjectId;

  @Prop({ type: [{ type: SchemaTypes.ObjectId, ref: 'User' }], default: [] })
  assignedTeacherIds!: Types.ObjectId[];

  @Prop({ enum: Object.values(PublishStatus), default: PublishStatus.Draft })
  publishStatus!: PublishStatus;

  @Prop({ required: false })
  coverImageUrl?: string;

  @Prop({ required: false })
  publishedAt?: Date;

  @Prop({ default: false })
  aiGenerated!: boolean;

  @Prop({ select: false })
  aiBuildFingerprint?: string;
}

export const CourseSchema = SchemaFactory.createForClass(Course);
CourseSchema.index({ teacherId: 1, publishStatus: 1 });
CourseSchema.index({ assignedTeacherIds: 1, publishStatus: 1 });
CourseSchema.index({ title: 'text', description: 'text', tags: 'text' });
