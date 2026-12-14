import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators';

import { BillingService } from './billing.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';

@ApiTags('Billing')
@Controller('billing')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class BillingController {
  constructor(private billingService: BillingService) {}

  @Post('subscriptions')
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Create subscription' })
  async createSubscription(
    @Req() req: Request,
    @Body() dto: CreateSubscriptionDto,
  ) {
    const membership = req.membership as { tenantId: string } | undefined;
    if (!membership) throw new Error('Unauthorized');

    return this.billingService.createSubscription(membership.tenantId, dto);
  }

  @Get('subscriptions')
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT')
  @ApiOperation({ summary: 'Get subscriptions' })
  async getSubscriptions(@Req() req: Request) {
    const membership = req.membership as { tenantId: string } | undefined;
    if (!membership) throw new Error('Unauthorized');

    return this.billingService.getSubscriptions(membership.tenantId);
  }

  @Get('subscriptions/:id')
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT')
  @ApiOperation({ summary: 'Get subscription by ID' })
  async getSubscription(@Req() req: Request, @Param('id') id: string) {
    const membership = req.membership as { tenantId: string } | undefined;
    if (!membership) throw new Error('Unauthorized');

    return this.billingService.getSubscription(membership.tenantId, id);
  }

  @Post('subscriptions/:id')
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Update subscription' })
  async updateSubscription(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: UpdateSubscriptionDto,
  ) {
    const membership = req.membership as { tenantId: string } | undefined;
    if (!membership) throw new Error('Unauthorized');

    return this.billingService.updateSubscription(membership.tenantId, id, dto);
  }

  @Post('subscriptions/:id/cancel')
  @Roles('OWNER')
  @ApiOperation({ summary: 'Cancel subscription' })
  async cancelSubscription(@Req() req: Request, @Param('id') id: string) {
    const membership = req.membership as { tenantId: string } | undefined;
    if (!membership) throw new Error('Unauthorized');

    return this.billingService.cancelSubscription(membership.tenantId, id);
  }
}
