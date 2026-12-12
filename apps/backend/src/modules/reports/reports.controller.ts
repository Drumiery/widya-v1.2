import {
  Controller,
  Get,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { RequireTenant, RequireOutlet } from '../../common/decorators';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(/* JwtAuthGuard, RolesGuard */)
@Controller('reports')
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Get('daily')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get daily sales report' })
  @ApiQuery({ name: 'date', required: false, type: String })
  async getDailyReport(@Query('date') date?: string, @Req() req: any) {
    const d = date ? new Date(date) : new Date();
    return this.reportsService.getDailySalesReport(req.tenant.id, req.outlet.id, d);
  }

  @Get('sales')
  @RequireTenant()
  @ApiOperation({ summary: 'Get sales report for period' })
  @ApiQuery({ name: 'startDate', required: true, type: String })
  @ApiQuery({ name: 'endDate', required: true, type: String })
  @ApiQuery({ name: 'period', required: false, enum: ['today', 'thisWeek', 'thisMonth', 'custom'] })
  async getSalesReport(@Query() params: any, @Req() req: any) {
    return this.reportsService.getSalesReport(req.tenant.id, params, req.outlet?.id);
  }

  @Get('stock')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get stock report' })
  async getStockReport(@Req() req: any) {
    return this.reportsService.getStockReport(req.tenant.id, req.outlet.id);
  }

  @Get('customers')
  @RequireTenant()
  @ApiOperation({ summary: 'Get customer report' })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  @ApiQuery({ name: 'period', required: false, enum: ['today', 'thisWeek', 'thisMonth', 'custom'] })
  async getCustomerReport(@Query() params: any, @Req() req: any) {
    return this.reportsService.getCustomerReport(req.tenant.id, params);
  }

  @Get('tax')
  @RequireTenant()
  @ApiOperation({ summary: 'Get tax (PPN) report' })
  @ApiQuery({ name: 'startDate', required: true, type: String })
  @ApiQuery({ name: 'endDate', required: true, type: String })
  async getTaxReport(@Query() params: any, @Req() req: any) {
    return this.reportsService.getTaxReport(req.tenant.id, params, req.outlet?.id);
  }

  @Get('cash-session')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get cash session report' })
  @ApiQuery({ name: 'startDate', required: true, type: String })
  @ApiQuery({ name: 'endDate', required: true, type: String })
  async getCashSessionReport(@Query() params: any, @Req() req: any) {
    return this.reportsService.getCashSessionReport(req.tenant.id, req.outlet.id, params);
  }

  @Get('export/:type')
  @RequireTenant()
  @ApiOperation({ summary: 'Export report as CSV/Excel' })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  async exportReport(@Param('type') type: string, @Query() params: any, @Req() req: any) {
    return this.reportsService.exportReport(req.tenant.id, type, params, req.outlet?.id);
  }
}