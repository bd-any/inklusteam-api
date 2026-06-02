import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsMongoId, IsString } from 'class-validator';

export class SaveTestAnswerDto {
  @ApiProperty()
  @IsMongoId()
  questionId!: string;

  @ApiProperty({ example: 'A' })
  @IsString()
  @IsIn(['A', 'B', 'C', 'D'])
  selectedOption!: string;
}
