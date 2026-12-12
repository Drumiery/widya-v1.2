import { IsString, IsUUID, IsNumber, IsEnum, Min, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod } from '@prisma/client';

export class PayDebtDto {
  @ApiProperty({ example: 'uuid-debt' })
  @IsUUID()
  debtId: string;

  @ApiProperty({ example: 500000 })
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiProperty({ enum: PaymentMethod, example: 'CASH' })
  @IsEnum(['CASH', 'QRIS', 'CARD', 'TRANSFER', 'EWALLET', 'CREDIT', 'OTHER'])
  method: PaymentMethod;

  @ApiPropertyOptional({ example: 'PAY-2024-001' })
  @IsOptional()
  @IsString()
  reference?: string;

  @ApiPropertyOptional({ example: 'Bayar cicilan bulan ini' })
  @IsOptional()
  @IsString()
  notes?: string;
}