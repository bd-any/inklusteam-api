import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsMongoId, IsOptional, IsString } from 'class-validator';

export class CreateScenarioChoiceDto {
  @ApiProperty()
  @IsMongoId()
  nodeId!: string;

  @ApiProperty()
  @IsString()
  label!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  nextNodeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  scoreDelta?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  recommendation?: string;
}
