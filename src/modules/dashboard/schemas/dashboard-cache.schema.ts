import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type DashboardCacheDocument = HydratedDocument<DashboardCache>;

@Schema({
  collection: 'dashboards_cache',
  timestamps: true,
  versionKey: false,
})
export class DashboardCache extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: false })
  userId?: Types.ObjectId;

  @Prop({ required: true })
  scope!: string;

  @Prop({ type: SchemaTypes.Mixed, default: {} })
  payload!: Record<string, unknown>;
}

export const DashboardCacheSchema = SchemaFactory.createForClass(DashboardCache);
