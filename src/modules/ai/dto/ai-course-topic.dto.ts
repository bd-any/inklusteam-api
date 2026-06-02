import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString, MaxLength } from 'class-validator';

export class AiCourseTopicDto {
  @ApiProperty({ example: 'Axborotni kodlash tushunchasi va uning ahamiyati' })
  @IsString()
  @MaxLength(180)
  title!: string;

  @ApiPropertyOptional({ example: 'Kodlashning maqsadi, kundalik hayotdagi roli va turlari.' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['axborot', 'kod', 'raqamli signal'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keyConcepts?: string[];
}
