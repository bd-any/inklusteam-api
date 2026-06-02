import { OmitType } from '@nestjs/swagger';
import { TeacherGenerateDto } from './teacher-generate.dto';

export class TeacherScenarioDto extends OmitType(TeacherGenerateDto, ['type'] as const) {}
