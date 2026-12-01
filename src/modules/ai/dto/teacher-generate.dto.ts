import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
  Max,
  Min,
} from 'class-validator';

export enum TeacherGenerationType {
  Quiz = 'quiz',
  LessonSummary = 'lesson_summary',
  LessonContent = 'lesson_content',
  AssignmentDraft = 'assignment_draft',
  ScenarioDraft = 'scenario_draft',
}

export class TeacherGenerateDto {
  @ApiProperty({ enum: TeacherGenerationType })
  @IsEnum(TeacherGenerationType)
  type!: TeacherGenerationType;

  @ApiProperty()
  @IsString()
  @MaxLength(12000)
  sourceText!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  additionalInstructions?: string;

  @ApiPropertyOptional({ example: 'uz' })
  @IsOptional()
  @IsString()
  language?: string;

  @ApiPropertyOptional({ example: 'intermediate' })
  @IsOptional()
  @IsString()
  difficultyLevel?: string;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  questionCount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  chatId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  courseId?: string;
}
