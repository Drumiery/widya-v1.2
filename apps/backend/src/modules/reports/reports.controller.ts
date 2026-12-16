import {
  Controller,
  Get,
  Query,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

import { ReportsService } from './reports.service';
import { JwtTenantGuard } from '../../common/guards/jwt-tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { RequireTenant, RequireOutlet, CurrentTenant, CurrentOutlet } from '../../common/decorators';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtTenantGuard, RolesGuard)
@Controller('reports')
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Get('daily')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get daily sales report' })
  @ApiQuery({ name: 'date', required: false, type: String })
  async getDailyReport(@Query('date') date: string | undefined, @CurrentTenant() tenant: any, @CurrentOutlet() outlet: any) {
    const d = date ? new Date(date) : new Date();
    return this.reportsService.getDailySalesReport(tenant.id, outlet.id, d);
  }

  @Get('sales')
  @RequireTenant()
  @ApiOperation({ summary: 'Get sales report for period' })
  @ApiQuery({ name: 'startDate', required: true, type: String })
  @ApiQuery({ name: 'endDate', required: true, type: String })
  async getSalesReport(@Query() params: any, @CurrentTenant() tenant: any, @CurrentOutlet() outlet?: any) {
    return this.reportsService.getSalesReport(tenant.id, params, outlet?.id);
  }

  @Get('stock')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get stock report' })
  async getStockReport(@CurrentTenant() tenant: any, @CurrentOutlet() outlet: any) {
    return this.reportsService.getStockReport(tenant.id, outlet.id);
  }

  @Get('export/:type')
  @RequireTenant()
  @ApiOperation({ summary: 'Export report' })
  @ApiQuery({ name: 'startDate', required: true, type: String })
  @ApiQuery({ name: 'endDate', required: true, type: String })
  async exportReport(@Param('type') type: string, @Query() params: any, @CurrentTenant() tenant: any, @CurrentOutlet() outlet?: any) {
    return this.reportsService.exportReport(type, params, tenant.id, outlet?.id);
  }
}
