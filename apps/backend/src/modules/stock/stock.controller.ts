import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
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
  @ApiQuery({ name: 'sort', required: false, type: String })
  @ApiQuery({ name: 'order', required: false, enum: ['asc', 'desc'] })
  async findStock(@Query() params: any, @Req() req: any) {
    return this.stockService.findStock(req.tenant.id, params, req.outlet?.id);
  }

  @Get('summary')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get stock summary' })
  async getSummary(@Req() req: any) {
    return this.stockService.getStockSummary(req.tenant.id, req.outlet?.id);
  }

  @Get('low-stock')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get low stock items' })
  async getLowStock(@Req() req: any) {
    return this.stockService.findLowStock(req.tenant.id, req.outlet?.id);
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

  @Get('variant/:variantId')
  @RequireTenant()
  @ApiOperation({ summary: 'Get stock for variant across outlets' })
  async findByVariant(@Param('variantId') variantId: string, @Req() req: any) {
    return this.stockService.findByVariant(req.tenant.id, variantId);
  }

  @Post('adjust')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Adjust stock (IN/OUT/ADJUSTMENT)' })
  async adjustStock(@Body() dto: any, @Req() req: any) {
    const result = await this.stockService.adjustStock(req.tenant.id, { ...dto, userId: req.user.sub });
    return { success: true, data: result };
  }

  @Post('bulk-adjust')
  @RequireTenant()
  @ApiOperation({ summary: 'Bulk adjust stock' })
  async bulkAdjust(@Body() dto: { adjustments: any[] }, @Req() req: any) {
    return this.stockService.bulkAdjustStock(req.tenant.id, dto.adjustments, req.user.sub);
  }

  @Post('stock-take')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Stock take / count' })
  async stockTake(@Body() dto: any, @Req() req: any) {
    return this.stockService.stockTake(req.tenant.id, { ...dto, outletId: req.outlet?.id }, req.user.sub);
  }

  @Post('transfer')
  @RequireTenant()
  @ApiOperation({ summary: 'Transfer stock between outlets' })
  async transfer(@Body() dto: any, @Req() req: any) {
    return this.stockService.transferStock(req.tenant.id, dto, req.user.sub);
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
}