import { IsEnum, IsNumber, IsOptional, IsDateString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PlanType, BillingCycle } from '@prisma/client';

export class CreateSubscriptionDto {
  @ApiProperty({ enum: PlanType })
  @IsEnum(PlanType)
  plan: PlanType = PlanType.FREE;

  @ApiProperty({ enum: BillingCycle, default: BillingCycle.MONTHLY })
  @IsOptional()
  @IsEnum(BillingCycle)
  billingCycle: BillingCycle = BillingCycle.MONTHLY;

  @ApiProperty({ example: 299000 })
  @IsNumber()
  price: number = 0;

  @ApiProperty({ example: '2025-12-31', required: false })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
