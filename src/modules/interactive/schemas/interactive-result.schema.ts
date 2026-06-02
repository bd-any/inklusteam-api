import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type InteractiveResultDocument = HydratedDocument<InteractiveResult>;

@Schema({
  collection: 'interactive_results',
  timestamps: true,
  versionKey: false,
})
export class InteractiveResult extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'InteractiveAttempt', required: true, unique: true })
  attemptId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'InteractivePackage', required: true })
  packageId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ default: 0 })
  score!: number;

  @Prop({ default: 100 })
  maxScore!: number;

  @Prop({ default: false })
  completed!: boolean;

  @Prop({ default: 0 })
  timeSpentSeconds!: number;

  @Prop({ type: SchemaTypes.Mixed, default: {} })
  rawData!: Record<string, unknown>;
}

export const InteractiveResultSchema = SchemaFactory.createForClass(InteractiveResult);
InteractiveResultSchema.index({ packageId: 1, studentId: 1, createdAt: -1 });
