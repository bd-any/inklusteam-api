import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsMongoId,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateMicroLessonDto {
  @ApiProperty()
  @IsMongoId()
  courseId!: string;

  @ApiProperty()
  @IsMongoId()
  moduleId!: string;

  @ApiProperty()
  @IsMongoId()
  lessonId!: string;

  @ApiProperty()
  @IsString()
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  content?: string;

  @ApiProperty()
  @Min(1)
  order!: number;

  @ApiPropertyOptional({ example: 7 })
  @IsOptional()
  @Min(1)
  estimatedDurationMinutes?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  mediaType?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;
}
