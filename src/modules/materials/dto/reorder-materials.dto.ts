import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsInt,
  IsMongoId,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class MaterialOrderItemDto {
  @ApiProperty()
  @IsMongoId()
  materialId!: string;

  @ApiProperty()
  @IsInt()
  order!: number;
}

export class ReorderMaterialsDto {
  @ApiProperty({ type: [MaterialOrderItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MaterialOrderItemDto)
  items!: MaterialOrderItemDto[];
}
