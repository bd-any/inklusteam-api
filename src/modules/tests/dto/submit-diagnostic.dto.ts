import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsIn, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class DiagnosticAnswerDto {
  @ApiProperty()
  @IsString()
  questionId!: string;

  @ApiProperty({ enum: ['A', 'B', 'C', 'D'] })
  @IsIn(['A', 'B', 'C', 'D'])
  selectedOption!: 'A' | 'B' | 'C' | 'D';
}

export class SubmitDiagnosticDto {
  @ApiProperty({ type: [DiagnosticAnswerDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DiagnosticAnswerDto)
  answers!: DiagnosticAnswerDto[];
}
