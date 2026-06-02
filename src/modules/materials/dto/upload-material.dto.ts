import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsMongoId,
  IsOptional,
  IsString,
  Min,
  ValidateIf,
} from 'class-validator';
import { MaterialVisibility } from '../../../common/enums/material-visibility.enum';

export class UploadMaterialDto {
  @ApiProperty()
  @IsString()
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @ValidateIf((dto) => !dto.moduleId)
  @IsOptional()
  @IsMongoId()
  lessonId?: string;

  @ApiPropertyOptional()
  @ValidateIf((dto) => !dto.lessonId)
  @IsOptional()
  @IsMongoId()
  moduleId?: string;

  @ApiPropertyOptional({ enum: MaterialVisibility })
  @IsOptional()
  @IsEnum(MaterialVisibility)
  visibility?: MaterialVisibility;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  downloadable?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  previewable?: boolean;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Min(1)
  order?: number;
}
