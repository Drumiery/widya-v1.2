import {
  IsArray,
  ValidateNested,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  IsEnum,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { TransactionType } from '@prisma/client';

export class TransactionItemDto {
  @ApiProperty({ example: 'uuid-variant' })
  @IsUUID()
  variantId: string;

  @ApiProperty({ example: 2 })
  @IsNumber()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional({ example: 75000 })
  @IsOptional()
  @Min(0)
  price?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Min(0)
  discount?: number;

  @ApiPropertyOptional({ enum: ['NONE', 'PERCENT', 'AMOUNT'], example: 'NONE' })
  @IsOptional()
  @IsEnum(['NONE', 'PERCENT', 'AMOUNT', 'BUY_X_GET_Y'])
  discountType?: 'NONE' | 'PERCENT' | 'AMOUNT' | 'BUY_X_GET_Y';

  @ApiPropertyOptional({ example: 'uuid-outlet' })
  @IsOptional()
  @IsUUID()
  outletId?: string;
}

export class PaymentDto {
  @ApiProperty({ enum: ['CASH', 'QRIS', 'CARD', 'TRANSFER', 'EWALLET', 'CREDIT', 'OTHER'], example: 'CASH' })
  @IsEnum(['CASH', 'QRIS', 'CARD', 'TRANSFER', 'EWALLET', 'CREDIT', 'OTHER'])
  method: string;

  @ApiProperty({ example: 100000 })
  @IsNumber()
  @Min(0)
  amount: number;

  @ApiPropertyOptional({ example: 'QRIS-REF-123' })
  @IsOptional()
  @IsString()
  reference?: string;

  @ApiPropertyOptional({ example: 'Bayar tunai' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ example: '2024-12-31' })
  @IsOptional()
  @IsString()
  dueDate?: string;
}

export class CreateTransactionDto {
  @ApiProperty({ type: [Object] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Object)
  items: { variantId: string; quantity: number; price?: number; discount?: number; discountType?: string; outletId?: string }[];

  @ApiProperty({ type: [Object] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Object)
  payments: { method: string; amount: number; reference?: string; notes?: string; dueDate?: string }[];

  @ApiPropertyOptional({ example: 'uuid-customer' })
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Min(0)
  discountAmount?: number;

  @ApiPropertyOptional({ example: 'Promo hari ini' })
  @IsOptional()
  @IsString()
  discountReason?: string;

  @ApiPropertyOptional({ enum: TransactionType, example: 'SALE' })
  @IsOptional()
  @IsEnum(['SALE', 'RETURN', 'EXCHANGE', 'LAYAWAY'])
  type?: TransactionType;

  @ApiPropertyOptional({ example: 'Catatan transaksi' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Min(0)
  serviceAmount?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Min(0)
  serviceRate?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Min(0)
  roundingAmount?: number;

  @ApiPropertyOptional({ example: '123456789012345' })
  @IsOptional()
  @IsString()
  taxNumber?: string;

  @ApiPropertyOptional({ example: 'RECEIPT-001' })
  @IsOptional()
  @IsString()
  receiptNumber?: string;
}