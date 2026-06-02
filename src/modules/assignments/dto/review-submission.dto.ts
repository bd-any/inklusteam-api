import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { SubmissionStatus } from '../schemas/submission.schema';

export class ReviewSubmissionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  teacherFeedback?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  score?: number;

  @ApiPropertyOptional({ enum: [SubmissionStatus.Reviewed, SubmissionStatus.Returned] })
  @IsOptional()
  @IsEnum(SubmissionStatus)
  status?: SubmissionStatus.Reviewed | SubmissionStatus.Returned;
}
