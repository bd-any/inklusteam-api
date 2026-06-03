import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsObject, IsOptional, IsString } from 'class-validator';
import { LabSubmissionStatus } from '../schemas/lab-submission.schema';

export class SubmitVirtualLabDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  inputValues?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  calculatedValues?: Record<string, unknown>;

  @ApiPropertyOptional({ type: [Object] })
  @IsOptional()
  @IsArray()
  resultTable?: unknown[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  conclusion?: string;

  @ApiPropertyOptional({
    enum: [LabSubmissionStatus.InProgress, LabSubmissionStatus.Submitted],
  })
  @IsOptional()
  @IsEnum(LabSubmissionStatus)
  status?: LabSubmissionStatus.InProgress | LabSubmissionStatus.Submitted;
}
