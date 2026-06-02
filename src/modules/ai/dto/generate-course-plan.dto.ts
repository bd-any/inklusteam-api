import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class GenerateCoursePlanDto {
  @ApiProperty({ example: 'Axborotlarni kodlash va uning turlari' })
  @IsString()
  @MaxLength(150)
  courseTitle!: string;

  @ApiPropertyOptional({ example: 'Informatika' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  subject?: string;

  @ApiProperty({ example: 5 })
  @IsInt()
  @Min(1)
  @Max(20)
  lessonCount!: number;

  @ApiPropertyOptional({
    type: [String],
    example: [
      'Axborotni kodlash tushunchasi',
      'Raqamli va analog kodlash',
    ],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  topics?: string[];

  @ApiPropertyOptional({ example: "O'rta" })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  difficultyLevel?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  includeTest?: boolean;

  @ApiPropertyOptional({ example: 5, default: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  questionCount?: number;
}
