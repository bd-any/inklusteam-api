import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type ScenarioNodeDocument = HydratedDocument<ScenarioNode>;

export enum ScenarioNodeType {
  Start = 'start',
  Decision = 'decision',
  End = 'end',
}

@Schema({
  collection: 'scenario_nodes',
  timestamps: true,
  versionKey: false,
})
export class ScenarioNode extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'Scenario', required: true })
  scenarioId!: Types.ObjectId;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  content!: string;

  @Prop({ enum: Object.values(ScenarioNodeType), default: ScenarioNodeType.Decision })
  nodeType!: ScenarioNodeType;

  @Prop({ required: true })
  order!: number;

  @Prop({ required: false })
  feedbackRule?: string;
}

export const ScenarioNodeSchema = SchemaFactory.createForClass(ScenarioNode);
ScenarioNodeSchema.index({ scenarioId: 1, order: 1 });
