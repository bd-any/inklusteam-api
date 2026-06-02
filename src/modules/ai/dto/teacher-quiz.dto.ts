import { OmitType } from '@nestjs/swagger';
import { TeacherGenerateDto } from './teacher-generate.dto';

export class TeacherQuizDto extends OmitType(TeacherGenerateDto, ['type'] as const) {}
