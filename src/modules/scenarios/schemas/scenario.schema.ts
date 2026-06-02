import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type ScenarioDocument = HydratedDocument<Scenario>;

@Schema({
  collection: 'scenarios',
  timestamps: true,
  versionKey: false,
})
export class Scenario extends BaseSchema {
  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  description!: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: false })
  courseId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Lesson', required: false })
  lessonId?: Types.ObjectId;

  @Prop({ type: [String], default: [] })
  tags!: string[];

  @Prop({ default: false })
  isPublished!: boolean;

  @Prop({ default: false })
  aiGenerated!: boolean;

  @Prop({ required: false })
  initialNodeId?: Types.ObjectId;

  @Prop({ default: 0 })
  passingScore!: number;

  @Prop({ required: false })
  draftSourceText?: string;
}

export const ScenarioSchema = SchemaFactory.createForClass(Scenario);
ScenarioSchema.index({ courseId: 1, isPublished: 1 });
