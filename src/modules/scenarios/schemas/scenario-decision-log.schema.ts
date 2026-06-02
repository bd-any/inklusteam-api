import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type ScenarioDecisionLogDocument = HydratedDocument<ScenarioDecisionLog>;

@Schema({
  collection: 'scenario_decision_logs',
  timestamps: true,
  versionKey: false,
})
export class ScenarioDecisionLog extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'ScenarioRun', required: true })
  runId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Scenario', required: true })
  scenarioId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'ScenarioNode', required: true })
  nodeId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'ScenarioChoice', required: true })
  choiceId!: Types.ObjectId;

  @Prop({ default: 0 })
  scoreAfterDecision!: number;
}

export const ScenarioDecisionLogSchema =
  SchemaFactory.createForClass(ScenarioDecisionLog);
ScenarioDecisionLogSchema.index({ runId: 1, createdAt: 1 });
