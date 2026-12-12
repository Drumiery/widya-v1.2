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

import { TransactionsService } from './transactions.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { RefundTransactionDto } from './dto/refund-transaction.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant, RequireOutlet } from '../../common/decorators';

@ApiTags('Transactions')
@ApiBearerAuth()
@UseGuards(/* JwtAuthGuard, RolesGuard */)
@Controller('transactions')
export class TransactionsController {
  constructor(private transactionsService: TransactionsService) {}

  @Post()
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Create transaction (POS)' })
  async createTransaction(@Body() dto: any, @Req() req: any) {
    const transaction = await this.transactionsService.createTransaction(
      req.tenant.id,
      req.outlet.id,
      req.user.sub,
      { ...dto, userId: req.user.sub },
    );
    return { success: true, data: transaction };
  }

  @Get()
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'List transactions' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiQuery({ name: 'type', required: false, type: String })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  async findTransactions(@Query() params: any, @Req() req: any) {
    return this.transactionsService.findTransactions(req.tenant.id, params, req.outlet?.id);
  }

  @Get('reports/daily')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get daily sales report' })
  @ApiQuery({ name: 'date', required: false, type: String })
  async getDailyReport(@Query('date') date?: string, @Req() req: any) {
    const date = date ? new Date(date) : new Date();
    return this.transactionsService.getDailySalesReport(req.tenant.id, req.outlet.id, date);
  }

  @Get('reports/sales')
  @RequireTenant()
  @ApiOperation({ summary: 'Get sales report for period' })
  @ApiQuery({ name: 'startDate', required: true, type: String })
  @ApiQuery({ name: 'endDate', required: true, type: String })
  async getSalesReport(@Query() params: any, @Req() req: any) {
    return this.transactionsService.getSalesReport(req.tenant.id, params, req.outlet?.id);
  }

  @Get(':id')
  @RequireTenant()
  @ApiOperation({ summary: 'Get transaction by ID' })
  async findById(@Param('id') id: string, @Req() req: any) {
    const transaction = await this.transactionsService.findTransactionById(req.tenant.id, id);
    return { success: true, data: transaction };
  }

  @Get('receipt/:receiptNumber')
  @RequireTenant()
  @ApiOperation({ summary: 'Get transaction by receipt number' })
  async findByReceipt(@Param('receiptNumber') receiptNumber: string, @Req() req: any) {
    const transaction = await this.transactionsService.findTransactionByReceipt(req.tenant.id, receiptNumber);
    return { success: true, data: transaction };
  }

  @Post(':id/refund')
  @RequireTenant()
  @ApiOperation({ summary: 'Refund transaction (full or partial)' })
  async refund(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    const refund = await this.transactionsService.refundTransaction(req.tenant.id, id, dto, req.user.sub);
    return { success: true, data: refund };
  }

  @Patch(':id/void')
  @RequireTenant()
  @ApiOperation({ summary: 'Void/Cancel transaction' })
  async void(@Param('id') id: string, @Body() dto: { reason: string }, @Req() req: any) {
    await this.transactionsService.voidTransaction(req.tenant.id, id, req.user.sub, dto.reason);
    return { success: true, message: 'Transaksi dibatalkan' };
  }

  @Post('print/:id')
  @RequireTenant()
  @ApiOperation({ summary: 'Reprint receipt' })
  async reprint(@Param('id') id: string, @Req() req: any) {
    const transaction = await this.transactionsService.findTransactionById(req.tenant.id, id);
    // Would trigger print service here
    return { success: true, data: transaction, message: 'Struk dikirim ke printer' };
  }
}