import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { LabReportStatus } from '../schemas/lab-report.schema';

export class ReviewLabReportDto {
  @ApiPropertyOptional({ enum: [LabReportStatus.Reviewed, LabReportStatus.NeedsRevision] })
  @IsOptional()
  @IsEnum(LabReportStatus)
  status?: LabReportStatus.Reviewed | LabReportStatus.NeedsRevision;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  score?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  teacherFeedback?: string;
}
