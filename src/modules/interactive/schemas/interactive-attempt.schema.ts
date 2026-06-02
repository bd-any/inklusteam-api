import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type InteractiveAttemptDocument = HydratedDocument<InteractiveAttempt>;

class InteractionLogEntry {
  @Prop({ required: true })
  eventType!: string;

  @Prop({ required: false })
  itemId?: string;

  @Prop({ type: SchemaTypes.Mixed, default: {} })
  payload!: Record<string, unknown>;

  @Prop({ default: Date.now })
  createdAt!: Date;
}

@Schema({
  collection: 'interactive_attempts',
  timestamps: true,
  versionKey: false,
})
export class InteractiveAttempt extends BaseSchema {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'InteractivePackage', required: true })
  packageId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Lesson', required: false })
  lessonId?: Types.ObjectId;

  @Prop({ default: 'in_progress' })
  status!: string;

  @Prop({ default: Date.now })
  startedAt!: Date;

  @Prop({ required: false })
  completedAt?: Date;

  @Prop({ type: [InteractionLogEntry], default: [] })
  interactionLogs!: InteractionLogEntry[];
}

export const InteractiveAttemptSchema = SchemaFactory.createForClass(InteractiveAttempt);
InteractiveAttemptSchema.index({ packageId: 1, studentId: 1, startedAt: -1 });
