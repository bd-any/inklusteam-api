import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsMongoId, IsOptional, IsString, MaxLength } from 'class-validator';

export class ScenarioAiDraftDto {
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  courseId?: string;
}
