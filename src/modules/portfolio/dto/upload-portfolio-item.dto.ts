import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsOptional, IsString } from 'class-validator';
import { PortfolioItemType } from '../schemas/portfolio-item.schema';

export class UploadPortfolioItemDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  courseId?: string;

  @ApiProperty()
  @IsString()
  title!: string;

  @ApiProperty({ enum: PortfolioItemType })
  @IsEnum(PortfolioItemType)
  itemType!: PortfolioItemType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Comma-separated tags' })
  @IsOptional()
  @IsString()
  tags?: string;
}
