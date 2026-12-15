import {
  IsString,
  IsNumber,
  IsUUID,
  IsEnum,
  Min,
  IsOptional,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { StockMovementType } from '@prisma/client';

export class AdjustStockDto {
  @ApiProperty({ example: 'uuid-variant' })
  @IsUUID()
  variantId: string;

  @ApiProperty({ example: 'uuid-outlet' })
  @IsUUID()
  outletId: string;

  @ApiProperty({ enum: StockMovementType, example: 'IN' })
  @IsEnum(['IN', 'OUT', 'ADJUSTMENT'])
  type: StockMovementType;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional({ example: 'PO-2024-001' })
  @IsOptional()
  @IsString()
  reference?: string;

  @ApiPropertyOptional({ example: 'PO-2024-001' })
  @IsOptional()
  @IsString()
  referenceId?: string;

  @ApiPropertyOptional({ example: 'PURCHASE_ORDER' })
  @IsOptional()
  @IsString()
  referenceType?: string;

  @ApiPropertyOptional({ example: 'Pembelian dari supplier' })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ example: 'Pembelian dari supplier' })
  @IsOptional()
  @IsString()
  notes?: string;
}
