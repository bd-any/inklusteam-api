import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsMongoId, IsOptional, IsString } from 'class-validator';

export class SubmitLabReportDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  courseId?: string;

  @ApiProperty({ example: 'Om qonuni laboratoriya hisoboti' })
  @IsString()
  title!: string;

  @ApiProperty({ example: 'ohms_law' })
  @IsString()
  labType!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  hypothesis?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
