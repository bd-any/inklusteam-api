import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type GroupDocument = HydratedDocument<Group>;

@Schema({
  collection: 'groups',
  timestamps: true,
  versionKey: false,
})
export class Group extends BaseSchema {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: false, trim: true })
  description?: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  teacherId!: Types.ObjectId;

  @Prop({ type: [{ type: SchemaTypes.ObjectId, ref: 'User' }], default: [] })
  studentIds!: Types.ObjectId[];

  @Prop({ type: [{ type: SchemaTypes.ObjectId, ref: 'Course' }], default: [] })
  courseIds!: Types.ObjectId[];

  @Prop({ default: true })
  isActive!: boolean;
}

export const GroupSchema = SchemaFactory.createForClass(Group);
GroupSchema.index({ teacherId: 1, isActive: 1 });
GroupSchema.index({ studentIds: 1, isActive: 1 });
GroupSchema.index({ courseIds: 1, isActive: 1 });
