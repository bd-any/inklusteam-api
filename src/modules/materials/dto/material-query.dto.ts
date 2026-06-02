import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsMongoId, IsOptional } from 'class-validator';

export class MaterialQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  lessonId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  moduleId?: string;
}
