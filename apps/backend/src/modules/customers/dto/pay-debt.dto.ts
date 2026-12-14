import { IsString, IsNumber, IsEnum, IsOptional, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PaymentMethod } from '@prisma/client';

export class PayDebtDto {
  @ApiProperty()
  @IsString()
  debtId: string = '';

  @ApiProperty()
  @IsNumber()
  @Min(1)
  amount: number = 0;

  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  method: PaymentMethod = PaymentMethod.CASH;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  reference?: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  notes?: string = '';
}
