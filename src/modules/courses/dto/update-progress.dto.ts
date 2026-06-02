import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsOptional, Max, Min } from 'class-validator';
import { LessonProgressStatus } from '../schemas/lesson-progress.schema';

export class UpdateProgressDto {
  @ApiProperty()
  @IsMongoId()
  courseId!: string;

  @ApiProperty()
  @IsMongoId()
  moduleId!: string;

  @ApiProperty()
  @IsMongoId()
  lessonId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  microLessonId?: string;

  @ApiProperty({ enum: LessonProgressStatus })
  @IsEnum(LessonProgressStatus)
  status!: LessonProgressStatus;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  @IsOptional()
  @Min(0)
  @Max(100)
  progressPercent?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Min(0)
  timeSpentSeconds?: number;
}
