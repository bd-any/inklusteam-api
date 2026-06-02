import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Min } from 'class-validator';
import { ScenarioNodeType } from '../schemas/scenario-node.schema';

export class CreateScenarioNodeDto {
  @ApiProperty()
  @IsString()
  title!: string;

  @ApiProperty()
  @IsString()
  content!: string;

  @ApiProperty({ enum: ScenarioNodeType })
  @IsEnum(ScenarioNodeType)
  nodeType!: ScenarioNodeType;

  @ApiProperty()
  @Min(1)
  order!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  feedbackRule?: string;
}
