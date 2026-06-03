import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { LabSubmissionStatus } from '../schemas/lab-submission.schema';

export class ReviewLabSubmissionDto {
  @ApiPropertyOptional({
    enum: [LabSubmissionStatus.Reviewed, LabSubmissionStatus.NeedsRevision],
  })
  @IsOptional()
  @IsEnum(LabSubmissionStatus)
  status?: LabSubmissionStatus.Reviewed | LabSubmissionStatus.NeedsRevision;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  score?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  teacherComment?: string;
}
