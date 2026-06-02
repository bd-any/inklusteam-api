import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type ScenarioChoiceDocument = HydratedDocument<ScenarioChoice>;

@Schema({
  collection: 'scenario_choices',
  timestamps: true,
  versionKey: false,
})
export class ScenarioChoice extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Scenario', required: true })
  scenarioId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'ScenarioNode', required: true })
  nodeId!: Types.ObjectId;

  @Prop({ required: true })
  label!: string;

  @Prop({ required: false })
  description?: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'ScenarioNode', required: false })
  nextNodeId?: Types.ObjectId;

  @Prop({ default: 0 })
  scoreDelta!: number;

  @Prop({ required: false })
  recommendation?: string;
}

export const ScenarioChoiceSchema = SchemaFactory.createForClass(ScenarioChoice);
ScenarioChoiceSchema.index({ nodeId: 1 });
