import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';

export type CertificateDocument = HydratedDocument<Certificate>;

export enum CertificateStatus {
  Active = 'active',
  Revoked = 'revoked',
}

@Schema({
  collection: 'certificates',
  timestamps: true,
  versionKey: false,
})
export class Certificate extends BaseSchema {
  @Prop({ required: true, trim: true })
  code!: string;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Course', required: true })
  courseId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  studentId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  issuedBy!: Types.ObjectId;

  @Prop({ default: Date.now })
  issuedAt!: Date;

  @Prop({ enum: Object.values(CertificateStatus), default: CertificateStatus.Active })
  status!: CertificateStatus;

  @Prop({ required: false })
  finalScore?: number;

  @Prop({ required: false })
  revokedAt?: Date;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: false })
  revokedBy?: Types.ObjectId;
}

export const CertificateSchema = SchemaFactory.createForClass(Certificate);
CertificateSchema.index({ studentId: 1, courseId: 1 });
CertificateSchema.index({ code: 1 }, { unique: true });
