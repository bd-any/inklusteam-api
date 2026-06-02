import { PartialType } from '@nestjs/swagger';
import { CreateCourseTestDto } from './create-course-test.dto';

export class UpdateCourseTestDto extends PartialType(CreateCourseTestDto) {}
