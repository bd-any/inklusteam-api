import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type AiProfileDocument = HydratedDocument<AiProfile>;

@Schema({
  collection: 'ai_profiles',
  timestamps: true,
  versionKey: false,
})
export class AiProfile extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ default: 0 })
  riskScore!: number;

  @Prop({ type: [String], default: [] })
  weakTopics!: string[];

  @Prop({ type: Object, default: {} })
  heatmap!: Record<string, number>;

  @Prop({ required: false })
  summary?: string;
}

export const AiProfileSchema = SchemaFactory.createForClass(AiProfile);
AiProfileSchema.index({ studentId: 1 }, { unique: true });
