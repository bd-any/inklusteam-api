import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsIn, IsOptional, IsString } from 'class-validator';

export class TestQuestionOptionDto {
  @ApiProperty({ example: 'A' })
  @IsString()
  @IsIn(['A', 'B', 'C', 'D'])
  key!: string;

  @ApiProperty({ example: 'To‘g‘ri javob matni' })
  @IsString()
  text!: string;
}

export class TestQuestionDto {
  @ApiProperty({ example: 'Kasrlarni qo‘shishda maxrajlar nima qilinadi?' })
  @IsString()
  prompt!: string;

  @ApiProperty({ type: [TestQuestionOptionDto] })
  @IsArray()
  @ArrayMinSize(4)
  options!: TestQuestionOptionDto[];

  @ApiProperty({ example: 'B' })
  @IsString()
  @IsIn(['A', 'B', 'C', 'D'])
  correctOption!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  explanation?: string;
}
