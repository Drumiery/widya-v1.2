import { IsEnum, IsNumber, IsOptional, IsDateString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PlanType, BillingCycle, SubscriptionStatus } from '@prisma/client';

export class UpdateSubscriptionDto {
  @ApiProperty({ enum: PlanType, required: false })
  @IsOptional()
  @IsEnum(PlanType)
  plan?: PlanType;

  @ApiProperty({ enum: BillingCycle, required: false })
  @IsOptional()
  @IsEnum(BillingCycle)
  billingCycle?: BillingCycle;

  @ApiProperty({ enum: SubscriptionStatus, required: false })
  @IsOptional()
  @IsEnum(SubscriptionStatus)
  status?: SubscriptionStatus;

  @ApiProperty({ example: 299000, required: false })
  @IsOptional()
  @IsNumber()
  price?: number;

  @ApiProperty({ example: '2025-12-31', required: false })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
