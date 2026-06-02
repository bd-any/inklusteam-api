import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SendSupportMessageDto {
  @ApiProperty({ example: 'Ustoz, 2-mavzu bo‘yicha savolim bor edi.', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  content?: string;
}
