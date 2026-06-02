import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type AssignmentDocument = HydratedDocument<Assignment>;

class RubricCriterion {
  @Prop({ required: true })
  title!: string;

  @Prop({ required: false })
  description?: string;

  @Prop({ required: true, default: 0 })
  weight!: number;
}

@Schema({
  collection: 'assignments',
  timestamps: true,
  versionKey: false,
})
export class Assignment extends BaseSchema {
  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  description!: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: true })
  courseId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'CourseModuleEntity', required: false })
  moduleId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Lesson', required: false })
  lessonId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  teacherId!: Types.ObjectId;

  @Prop({ required: false })
  dueAt?: Date;

  @Prop({ default: 100 })
  maxScore!: number;

  @Prop({ type: [RubricCriterion], default: [] })
  rubric!: RubricCriterion[];

  @Prop({ type: [String], default: ['text', 'file', 'link'] })
  allowedSubmissionTypes!: string[];

  @Prop({ default: true })
  isPublished!: boolean;
}

export const AssignmentSchema = SchemaFactory.createForClass(Assignment);
AssignmentSchema.index({ courseId: 1, dueAt: 1 });
AssignmentSchema.index({ teacherId: 1, createdAt: -1 });
