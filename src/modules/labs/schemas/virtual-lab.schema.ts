import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type VirtualLabDocument = HydratedDocument<VirtualLab>;

@Schema({ _id: false, versionKey: false })
export class LabFormula {
  @Prop({ required: true, trim: true })
  label!: string;

  @Prop({ required: true, trim: true })
  expression!: string;

  @Prop({ required: false, trim: true })
  description?: string;
}

export const LabFormulaSchema = SchemaFactory.createForClass(LabFormula);

@Schema({
  collection: 'virtual_labs',
  timestamps: true,
  versionKey: false,
})
export class VirtualLab extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: false })
  courseId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'CourseModuleEntity', required: false })
  moduleId?: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'CourseTest', required: false })
  linkedTestId?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: true, trim: true, unique: true })
  slug!: string;

  @Prop({ required: true, trim: true })
  shortDescription!: string;

  @Prop({ required: true, trim: true })
  goal!: string;

  @Prop({ type: [String], default: [] })
  equipment!: string[];

  @Prop({ type: [String], default: [] })
  theory!: string[];

  @Prop({ type: [LabFormulaSchema], default: [] })
  formulas!: LabFormula[];

  @Prop({ type: [String], default: [] })
  safetyNotes!: string[];

  @Prop({ type: [String], default: [] })
  procedureSteps!: string[];

  @Prop({ type: [String], default: [] })
  controlQuestions!: string[];

  @Prop({ required: true, trim: true })
  simulationType!: string;

  @Prop({ type: SchemaTypes.Mixed, default: {} })
  parametersSchema!: Record<string, unknown>;

  @Prop({ type: SchemaTypes.Mixed, default: {} })
  resultSchema!: Record<string, unknown>;

  @Prop({ type: SchemaTypes.Mixed, default: {} })
  defaultValues!: Record<string, unknown>;

  @Prop({ default: true })
  isPublished!: boolean;
}

export const VirtualLabSchema = SchemaFactory.createForClass(VirtualLab);
VirtualLabSchema.index({ courseId: 1, isPublished: 1, deletedAt: 1 });
