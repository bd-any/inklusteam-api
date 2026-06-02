import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { AiCourseTopicDto } from './ai-course-topic.dto';

class AiGeneratedCourseQuestionOptionDto {
  @ApiProperty({ enum: ['A', 'B', 'C', 'D'] })
  @IsString()
  key!: 'A' | 'B' | 'C' | 'D';

  @ApiProperty()
  @IsString()
  text!: string;
}

class AiGeneratedCourseQuestionDto {
  @ApiProperty()
  @IsString()
  prompt!: string;

  @ApiProperty({ type: [AiGeneratedCourseQuestionOptionDto] })
  @IsArray()
  @ArrayMinSize(4)
  @ValidateNested({ each: true })
  @Type(() => AiGeneratedCourseQuestionOptionDto)
  options!: AiGeneratedCourseQuestionOptionDto[];

  @ApiProperty({ enum: ['A', 'B', 'C', 'D'] })
  @IsString()
  correctOption!: 'A' | 'B' | 'C' | 'D';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  explanation?: string;
}

class AiGeneratedCourseTestDto {
  @ApiProperty()
  @IsString()
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ type: [AiGeneratedCourseQuestionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AiGeneratedCourseQuestionDto)
  questions!: AiGeneratedCourseQuestionDto[];
}

export class AiGeneratedCourseTopicDto extends AiCourseTopicDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  homework?: string;

  @ApiPropertyOptional({ type: AiGeneratedCourseTestDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => AiGeneratedCourseTestDto)
  test?: AiGeneratedCourseTestDto | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  warnings?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(250)
  generationError?: string;
}
