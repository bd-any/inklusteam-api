import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { BaseSchema } from '../../../common/schemas/base.schema';
import { Role } from '../../../common/enums/role.enum';

export type UserDocument = HydratedDocument<User>;

@Schema({
  collection: 'users',
  timestamps: true,
  versionKey: false,
})
export class User extends BaseSchema {
  @Prop({ required: true, trim: true })
  firstName!: string;

  @Prop({ required: true, trim: true })
  lastName!: string;

  @Prop({ required: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ required: true })
  passwordHash!: string;

  @Prop({ type: [String], enum: Object.values(Role), default: [Role.Student] })
  roles!: Role[];

  @Prop({ required: false, trim: true })
  phone?: string;

  @Prop({ required: false })
  avatarUrl?: string;

  @Prop({ default: 'uz' })
  locale!: string;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ default: false })
  isSystemAdmin!: boolean;

  @Prop({ required: false })
  lastLoginAt?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index({ roles: 1, isActive: 1 });
UserSchema.index(
  { email: 1 },
  {
    name: 'email_active_unique',
    unique: true,
    partialFilterExpression: {
      deletedAt: null,
    },
  },
);
