import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsMongoId, IsOptional, IsString } from 'class-validator';

export class SubmitLabReportDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  courseId?: string;

  @ApiProperty({ example: 'Kepler qonunlari laboratoriya hisoboti' })
  @IsString()
  title!: string;

  @ApiProperty({ example: 'kepler_laws' })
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
