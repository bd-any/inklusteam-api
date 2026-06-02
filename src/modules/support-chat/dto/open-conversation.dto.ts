import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId } from 'class-validator';

export class OpenConversationDto {
  @ApiProperty()
  @IsMongoId()
  counterpartId!: string;
}
