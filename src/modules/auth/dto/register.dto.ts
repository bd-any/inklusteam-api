import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { Role } from '../../../common/enums/role.enum';

export class RegisterDto {
  @ApiProperty({ example: 'Dilshod' })
  @IsString()
  firstName!: string;

  @ApiProperty({ example: 'Rahmonov' })
  @IsString()
  lastName!: string;

  @ApiProperty({ example: 'student@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ minLength: 8, example: 'StrongPassword123!' })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiPropertyOptional({ enum: [Role.Student, Role.Teacher], default: Role.Student })
  @IsOptional()
  @IsEnum(Role)
  role?: Role.Student | Role.Teacher;
}
