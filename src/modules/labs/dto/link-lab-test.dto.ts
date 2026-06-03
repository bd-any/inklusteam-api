import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsMongoId, IsOptional } from 'class-validator';

export class LinkLabTestDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  linkedTestId?: string;
}
