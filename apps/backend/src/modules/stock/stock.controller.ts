import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

import { StockService } from './stock.service';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { TransferStockDto } from './dto/transfer-stock.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant, RequireOutlet } from '../../common/decorators';

@ApiTags('Stock')
@ApiBearerAuth()
@UseGuards(/* JwtAuthGuard, RolesGuard */)
@Controller('stock')
export class StockController {
  constructor(private stockService: StockService) {}

  @Get()
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'List stock with pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'lowStock', required: false, type: Boolean })
  async findAll(@Req() req: any, @Query() params: any) {
    return this.stockService.findAll(req.tenant.id, params, req.outlet?.id);
  }

  @Get('low-stock')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get low stock items' })
  async getLowStock(@Req() req: any) {
    return this.stockService.getLowStock(req.tenant.id, req.outlet?.id);
  }

  @Get('summary')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get stock summary' })
  async getSummary(@Req() req: any) {
    return this.stockService.getStockSummary(req.tenant.id, req.outlet?.id);
  }

  @Post('adjust')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Adjust stock (IN/OUT/ADJUSTMENT)' })
  async adjustStock(@Req() req: any, @Body() dto: AdjustStockDto) {
    return this.stockService.adjustStock(req.tenant.id, req.outlet.id, dto);
  }

  @Post('bulk-adjust')
  @RequireTenant()
  @ApiOperation({ summary: 'Bulk adjust stock' })
  async bulkAdjustStock(@Req() req: any, @Body() dto: any) {
    return this.stockService.bulkAdjustStock(req.tenant.id, dto);
  }

  @Get('movements')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get stock movements' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'type', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  async getMovements(@Query() params: any, @Req() req: any) {
    return this.stockService.getMovements(req.tenant.id, params, req.outlet?.id);
  }

  @Post('transfer')
  @RequireTenant()
  @ApiOperation({ summary: 'Transfer stock between outlets' })
  async transfer(@Body() dto: any, @Req() req: any) {
    return this.stockService.transferStock(req.tenant.id, dto, req.user.sub);
  }
}
