import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsNumber, IsObject, IsOptional, IsString, Max, Min } from 'class-validator';
import { LearningEventType } from '../schemas/learning-event.schema';

export class CreateLearningEventDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  courseId?: string;

  @ApiProperty({ enum: LearningEventType })
  @IsEnum(LearningEventType)
  eventType!: LearningEventType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  topic?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  score?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
