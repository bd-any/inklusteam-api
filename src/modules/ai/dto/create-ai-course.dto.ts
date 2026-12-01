import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { AiGeneratedCourseTopicDto } from './ai-generated-course-topic.dto';
import { GenerateCoursePlanDto } from './generate-course-plan.dto';

export class CreateAiCourseDto extends GenerateCoursePlanDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  requestId?: string;

  @ApiProperty({ type: [AiGeneratedCourseTopicDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => AiGeneratedCourseTopicDto)
  selectedTopics!: AiGeneratedCourseTopicDto[];
}
