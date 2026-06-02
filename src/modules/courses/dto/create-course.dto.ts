import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateCourseDto {
  @ApiProperty({ example: 'Ikkinchi semestr fizika modullari' })
  @IsString()
  @MaxLength(150)
  title!: string;

  @ApiProperty({ example: 'ikkinchi-semestr-fizika-modullari' })
  @IsString()
  slug!: string;

  @ApiProperty()
  @IsString()
  description!: string;

  @ApiPropertyOptional({ isArray: true, example: ['fizika', 'virtual-laboratoriya'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ example: 'beginner' })
  @IsOptional()
  @IsString()
  difficultyLevel?: string;

  @ApiPropertyOptional({ example: 180 })
  @IsOptional()
  @Min(0)
  estimatedDurationMinutes?: number;

  @ApiPropertyOptional({ example: 'video' })
  @IsOptional()
  @IsString()
  mediaType?: string;

  @ApiPropertyOptional({ default: 'uz' })
  @IsOptional()
  @IsString()
  locale?: string;

  @ApiPropertyOptional({ default: 'uz', deprecated: true })
  @IsOptional()
  @IsString()
  language?: string;

  @ApiPropertyOptional({ example: 'https://cdn.inklusteam.uz/course-cover.png' })
  @IsOptional()
  @IsString()
  coverImageUrl?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  aiGenerated?: boolean;

  @ApiPropertyOptional({ description: 'Admin can assign teacher explicitly' })
  @IsOptional()
  @IsMongoId()
  teacherId?: string;

  @ApiPropertyOptional({
    description: 'Teachers assigned to manage this course',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsMongoId({ each: true })
  assignedTeacherIds?: string[];
}
