import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type AiRecommendationDocument = HydratedDocument<AiRecommendation>;

@Schema({
  collection: 'ai_recommendations',
  timestamps: true,
  versionKey: false,
})
export class AiRecommendation extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  description!: string;

  @Prop({ required: false })
  topic?: string;

  @Prop({ default: 'rule_based' })
  source!: string;

  @Prop({ default: false })
  dismissed!: boolean;
}

export const AiRecommendationSchema = SchemaFactory.createForClass(AiRecommendation);
AiRecommendationSchema.index({ studentId: 1, createdAt: -1 });
