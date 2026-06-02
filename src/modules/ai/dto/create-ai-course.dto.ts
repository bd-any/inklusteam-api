import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, ValidateNested } from 'class-validator';
import { AiGeneratedCourseTopicDto } from './ai-generated-course-topic.dto';
import { GenerateCoursePlanDto } from './generate-course-plan.dto';

export class CreateAiCourseDto extends GenerateCoursePlanDto {
  @ApiProperty({ type: [AiGeneratedCourseTopicDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AiGeneratedCourseTopicDto)
  selectedTopics!: AiGeneratedCourseTopicDto[];
}
