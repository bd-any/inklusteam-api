import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class AiSettingsTestDto {
  @ApiPropertyOptional({ example: 'OpenAI AI ulanishini tekshir.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  prompt?: string;
}
