import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsMongoId, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

export class GenerateAiTestDto {
  @ApiProperty()
  @IsMongoId()
  courseId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  moduleId?: string;

  @ApiProperty()
  @IsString()
  @MinLength(3)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty()
  @IsString()
  @MinLength(20)
  sourceText!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  difficultyLevel?: string;

  @ApiProperty({ minimum: 1, maximum: 20 })
  @IsInt()
  @Min(1)
  @Max(20)
  questionCount!: number;
}
