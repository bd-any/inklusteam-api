import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type ScenarioRunDocument = HydratedDocument<ScenarioRun>;

@Schema({
  collection: 'scenario_runs',
  timestamps: true,
  versionKey: false,
})
export class ScenarioRun extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Scenario', required: true })
  scenarioId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'ScenarioNode', required: false })
  currentNodeId?: Types.ObjectId;

  @Prop({ default: 'in_progress' })
  status!: string;

  @Prop({ default: 0 })
  score!: number;

  @Prop({ type: [SchemaTypes.ObjectId], default: [] })
  pathNodeIds!: Types.ObjectId[];

  @Prop({ type: [SchemaTypes.ObjectId], default: [] })
  pathChoiceIds!: Types.ObjectId[];

  @Prop({ default: Date.now })
  startedAt!: Date;

  @Prop({ required: false })
  completedAt?: Date;

  @Prop({ required: false })
  finalFeedback?: string;

  @Prop({ type: [String], default: [] })
  recommendations!: string[];
}

export const ScenarioRunSchema = SchemaFactory.createForClass(ScenarioRun);
ScenarioRunSchema.index({ scenarioId: 1, studentId: 1, createdAt: -1 });
