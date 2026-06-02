import { ApiPropertyOptional } from '@nestjs/swagger';
import { Prop } from '@nestjs/mongoose';
import { Types } from 'mongoose';

export abstract class BaseSchema {
  @ApiPropertyOptional()
  @Prop({ type: Types.ObjectId, ref: 'User', required: false })
  createdBy?: Types.ObjectId;

  @ApiPropertyOptional()
  @Prop({ type: Types.ObjectId, ref: 'User', required: false })
  updatedBy?: Types.ObjectId;

  @ApiPropertyOptional()
  @Prop({ type: Date, required: false, default: null })
  deletedAt?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}
