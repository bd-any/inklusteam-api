import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class ReviewModerationItemDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  moderatorNote?: string;
}
