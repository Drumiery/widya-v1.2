import { IsString, IsUUID, IsArray, ValidateNested, IsNumber, Min, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class TransferItemDto {
  @ApiProperty({ example: 'uuid-variant' })
  @IsUUID()
  variantId: string;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(1)
  quantity: number;
}

export class TransferStockDto {
  @ApiProperty({ example: 'uuid-outlet-from' })
  @IsUUID()
  fromOutletId: string;

  @ApiProperty({ example: 'uuid-outlet-to' })
  @IsUUID()
  toOutletId: string;

  @ApiProperty({ type: [Object] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Object)
  items: { variantId: string; quantity: number }[];

  @ApiPropertyOptional({ example: 'TRF-2024-001' })
  @IsOptional()
  @IsString()
  reference?: string;

  @ApiPropertyOptional({ example: 'Transfer antar cabang' })
  @IsOptional()
  @IsString()
  notes?: string;
}