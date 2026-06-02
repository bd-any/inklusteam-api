import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class SendChatMessageDto {
  @ApiProperty()
  @IsString()
  @MaxLength(4000)
  message!: string;
}
