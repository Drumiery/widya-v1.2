import { Controller, Get, Post, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

import { BillingService } from './billing.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant } from '../../common/decorators';

@ApiTags('Billing')
@ApiBearerAuth()
@UseGuards(/* JwtAuthGuard, RolesGuard */)
@Controller('billing')
export class BillingController {
  constructor(private billingService: BillingService) {}

  @Post('subscription')
  @ApiOperation({ summary: 'Create subscription for tenant' })
  async createSubscription(
    @Body() body: { plan: string; billingCycle: string },
    @Req() req: any,
  ) {
    const subscription = await this.billingService.createSubscription(
      req.tenant.id,
      body.plan,
      body.billingCycle,
    );
    return { success: true, data: subscription };
  }

  @Get('subscription')
  @RequireTenant()
  @ApiOperation({ summary: 'Get current subscription' })
  async getSubscription(@Req() req: any) {
    const subscription = await this.billingService.getSubscription(req.tenant.id);
    return { success: true, data: subscription };
  }

  @Post('subscription/cancel')
  @RequireTenant()
  @ApiOperation({ summary: 'Cancel subscription' })
  async cancelSubscription(@Req() req: any) {
    await this.billingService.cancelSubscription(req.tenant.id);
    return { success: true, message: 'Subscription dibatalkan' };
  }

  @Post('subscription/renew')
  @RequireTenant()
  @ApiOperation({ summary: 'Renew subscription' })
  async renewSubscription(@Req() req: any) {
    const subscription = await this.billingService.renewSubscription(req.tenant.id);
    return { success: true, data: subscription };
  }

  @Get('limits')
  @RequireTenant()
  @ApiOperation({ summary: 'Check usage limits' })
  async checkLimits(@Req() req: any) {
    const limits = await this.billingService.checkLimits(req.tenant.id);
    return { success: true, data: limits };
  }

  @Get('invoice')
  @RequireTenant()
  @ApiOperation({ summary: 'Generate invoice' })
  async generateInvoice(@Req() req: any) {
    const invoice = await this.billingService.generateInvoice(req.tenant.id);
    return { success: true, data: invoice };
  }
}