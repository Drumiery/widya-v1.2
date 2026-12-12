import { IsArray, IsOptional, IsString, IsNumber, IsUUID, ValidateNested, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class RefundItemDto {
  @ApiProperty({ example: 'uuid-transaction-item' })
  @IsUUID()
  id: string;

  @ApiProperty({ example: 1 })
  @IsNumber()
  @Min(1)
  quantity: number;
}

export class RefundTransactionDto {
  @ApiPropertyOptional({ type: [Object] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Object)
  items?: { id: string; quantity: number }[];

  @ApiProperty({ enum: ['CASH', 'QRIS', 'CARD', 'TRANSFER', 'EWALLET', 'CREDIT', 'OTHER'], example: 'CASH' })
  @IsEnum(['CASH', 'QRIS', 'CARD', 'TRANSFER', 'EWALLET', 'CREDIT', 'OTHER'])
  refundMethod: string;

  @ApiPropertyOptional({ example: 'Barang rusak' })
  @IsOptional()
  @IsString()
  reason?: string;
}