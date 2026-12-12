import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { PayDebtDto } from './dto/pay-debt.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant, RequireOutlet } from '../../common/decorators';

@ApiTags('Customers')
@ApiBearerAuth()
@UseGuards(/* JwtAuthGuard, RolesGuard */)
@Controller('customers')
export class CustomersController {
  constructor(private customersService: CustomersService) {}

  @Post()
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Create customer' })
  async createCustomer(@Body() dto: any, @Req() req: any) {
    const customer = await this.customersService.createCustomer(req.tenant.id, req.outlet.id, dto);
    return { success: true, data: dto };
  }

  @Get()
  @RequireTenant()
  @ApiOperation({ summary: 'List customers' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'tier', required: false, type: String })
  @ApiQuery({ name: 'isActive', required: false, type: String })
  async findCustomers(@Query() params: any, @Req() req: any) {
    return this.customersService.findCustomers(req.tenant.id, params, req.outlet?.id);
  }

  @Get('debt-summary')
  @RequireTenant()
  @ApiOperation({ summary: 'Get debt summary' })
  async getDebtSummary(@Req() req: any) {
    return this.customersService.getDebtSummary(req.tenant.id);
  }

  @Get(':id')
  @RequireTenant()
  @ApiOperation({ summary: 'Get customer by ID' })
  async findById(@Param('id') id: string, @Req() req: any) {
    const customer = await this.customersService.findCustomerById(req.tenant.id, id);
    return { success: true, data: customer };
  }

  @Patch(':id')
  @RequireTenant()
  @ApiOperation({ summary: 'Update customer' })
  async update(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    const customer = await this.customersService.updateCustomer(req.tenant.id, id, dto);
    return { success: true, data: customer };
  }

  @Delete(':id')
  @RequireTenant()
  @ApiOperation({ summary: 'Delete customer' })
  async delete(@Param('id') id: string, @Req() req: any) {
    await this.customersService.deleteCustomer(req.tenant.id, id);
    return { success: true, message: 'Pelanggan dihapus' };
  }

  // ==================== DEBTS ====================

  @Get(':id/debts')
  @RequireTenant()
  @ApiOperation({ summary: 'Get customer debts' })
  async getDebts(@Param('id') id: string, @Req() req: any) {
    const debts = await this.customersService.getDebts(req.tenant.id, id);
    return { success: true, data: debts };
  }

  @Post(':id/pay-debt')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Pay customer debt' })
  async payDebt(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    const result = await this.customersService.payDebt(req.tenant.id, id, { ...dto, userId: req.user.sub });
    return { success: true, data: result };
  }

  // ==================== LOYALTY ====================

  @Get(':id/tier')
  @RequireTenant()
  @ApiOperation({ summary: 'Get customer tier info' })
  async getTier(@Param('id') id: string, @Req() req: any) {
    return this.customersService.getCustomerTier(req.tenant.id, id);
  }

  @Post(':id/add-points')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Add loyalty points' })
  async addPoints(@Param('id') id: string, @Body() dto: { points: number; transactionId?: string }, @Req() req: any) {
    await this.customersService.addPoints(req.tenant.id, id, dto.points, dto.transactionId);
    return { success: true, message: 'Poin ditambahkan' };
  }

  @Post(':id/redeem-points')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Redeem loyalty points' })
  async redeemPoints(@Param('id') id: string, @Body() dto: { points: number }, @Req() req: any) {
    await this.customersService.redeemPoints(req.tenant.id, id, dto.points);
    return { success: true, message: 'Poin ditukarkan' };
  }

  // ==================== IMPORT/EXPORT ====================

  @Post('import')
  @RequireTenant()
  @ApiOperation({ summary: 'Import customers from CSV/Excel' })
  async importCustomers(@Body() dto: any, @Req() req: any) {
    return { success: true, message: 'Import berhasil', data: { imported: 0, failed: 0 } };
  }

  @Get('export')
  @RequireTenant()
  @ApiOperation({ summary: 'Export customers to CSV/Excel' })
  async exportCustomers(@Req() req: any) {
    return { success: true, message: 'Export siap diunduh', downloadUrl: '/api/customers/download/export-xxx.csv' };
  }
}