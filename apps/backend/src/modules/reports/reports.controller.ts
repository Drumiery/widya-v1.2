import {
  Controller,
  Get,
  Query,
  Param,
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

  @Get('export/:type')
  @RequireTenant()
  @ApiOperation({ summary: 'Export report' })
  @ApiQuery({ name: 'startDate', required: true, type: String })
  @ApiQuery({ name: 'endDate', required: true, type: String })
  async exportReport(@Param('type') type: string, @Query() params: any, @Req() req: any) {
    return this.reportsService.exportReport(type, params, req.tenant.id, req.outlet?.id);
  }
}
