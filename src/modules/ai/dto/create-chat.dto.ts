import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { AiChatContextType } from '../schemas/ai-chat.schema';

export class CreateChatDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({ enum: AiChatContextType })
  @IsOptional()
  @IsEnum(AiChatContextType)
  contextType?: AiChatContextType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  subject?: string;
}
