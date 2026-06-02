import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { Role } from '../../../common/enums/role.enum';

const assignableRoles = [
  Role.Student,
  Role.Teacher,
  Role.Methodist,
  Role.Expert,
  Role.Moderator,
] as const;

export class AdminCreateUserDto {
  @ApiProperty({ example: 'Aziza' })
  @IsString()
  firstName!: string;

  @ApiProperty({ example: 'Karimova' })
  @IsString()
  lastName!: string;

  @ApiProperty({ example: 'teacher@inklusteam.uz' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ minLength: 8, example: 'StrongPassword123!' })
  @IsOptional()
  @IsString()
  @MinLength(8)
  password?: string;

  @ApiProperty({ enum: assignableRoles, isArray: true, example: [Role.Teacher] })
  @IsArray()
  @ArrayNotEmpty()
  @IsEnum(Role, { each: true })
  roles!: Role[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
