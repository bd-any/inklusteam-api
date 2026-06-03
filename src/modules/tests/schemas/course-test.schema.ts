import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type CourseTestDocument = HydratedDocument<CourseTest>;

@Schema({ _id: false, versionKey: false })
export class TestQuestionOption {
  @Prop({ required: true, trim: true })
  key!: string;

  @Prop({ required: true, trim: true })
  text!: string;
}

export const TestQuestionOptionSchema = SchemaFactory.createForClass(TestQuestionOption);

@Schema({ _id: true, versionKey: false })
export class TestQuestion {
  _id?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  prompt!: string;

  @Prop({ type: [TestQuestionOptionSchema], required: true })
  options!: TestQuestionOption[];

  @Prop({ required: true, trim: true })
  correctOption!: string;

  @Prop({ required: false, trim: true })
  explanation?: string;

  @Prop({ required: true, min: 1 })
  order!: number;
}

export const TestQuestionSchema = SchemaFactory.createForClass(TestQuestion);

@Schema({
  collection: 'tests',
  timestamps: true,
  versionKey: false,
})
export class CourseTest extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: true })
  courseId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'CourseModuleEntity', required: false })
  moduleId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'VirtualLab', required: false })
  labId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  teacherId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: false, trim: true })
  description?: string;

  @Prop({ default: 20 })
  durationMinutes!: number;

  @Prop({ default: 1 })
  attemptsLimit!: number;

  @Prop({ default: false })
  showCorrectAnswers!: boolean;

  @Prop({ default: false })
  shuffleQuestions!: boolean;

  @Prop({ default: false })
  shuffleOptions!: boolean;

  @Prop({ default: true })
  isPublished!: boolean;

  @Prop({ default: false })
  aiGenerated!: boolean;

  @Prop({ type: [TestQuestionSchema], default: [] })
  questions!: TestQuestion[];
}

export const CourseTestSchema = SchemaFactory.createForClass(CourseTest);
CourseTestSchema.index({ courseId: 1, teacherId: 1, deletedAt: 1 });
CourseTestSchema.index({ moduleId: 1, deletedAt: 1 });
CourseTestSchema.index({ labId: 1, deletedAt: 1 });

