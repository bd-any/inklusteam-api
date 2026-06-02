import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { AiCourseTopicDto } from './ai-course-topic.dto';
import { GenerateCoursePlanDto } from './generate-course-plan.dto';

export class GenerateCourseTopicContentDto extends GenerateCoursePlanDto {
  @ApiProperty({ type: AiCourseTopicDto })
  @ValidateNested()
  @Type(() => AiCourseTopicDto)
  topic!: AiCourseTopicDto;
}
