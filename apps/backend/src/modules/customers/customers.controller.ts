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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { PayDebtDto } from './dto/pay-debt.dto';
import { JwtTenantGuard } from '../../common/guards/jwt-tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant, RequireOutlet, CurrentTenant, CurrentOutlet, CurrentUser } from '../../common/decorators';

@ApiTags('Customers')
@ApiBearerAuth()
@UseGuards(JwtTenantGuard, RolesGuard)
@Controller('customers')
export class CustomersController {
  constructor(private customersService: CustomersService) {}

  @Post()
  @RequireTenant()
  @RequireOutlet()
  @Roles('OWNER', 'MANAGER', 'CASHIER')
  @ApiOperation({ summary: 'Create customer' })
  async createCustomer(@Body() dto: CreateCustomerDto, @CurrentTenant() tenant: any, @CurrentOutlet() outlet: any) {
    const customer = await this.customersService.createCustomer(tenant.id, outlet.id, dto);
    return { success: true, data: customer };
  }

  @Get()
  @RequireTenant()
  @Roles('OWNER', 'MANAGER', 'CASHIER', 'VIEWER')
  @ApiOperation({ summary: 'List customers' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'tier', required: false, type: String })
  @ApiQuery({ name: 'isActive', required: false, type: String })
  async findCustomers(@Query() params: any, @CurrentTenant() tenant: any, @CurrentOutlet() outlet?: any) {
    return this.customersService.findCustomers(tenant.id, params, outlet?.id);
  }

  @Get('debt-summary')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT')
  @ApiOperation({ summary: 'Get debt summary' })
  async getDebtSummary(@CurrentTenant() tenant: any) {
    return this.customersService.getDebtSummary(tenant.id);
  }

  @Get(':id')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER', 'CASHIER', 'VIEWER')
  @ApiOperation({ summary: 'Get customer by ID' })
  async findById(@Param('id') id: string, @CurrentTenant() tenant: any) {
    const customer = await this.customersService.findCustomerById(tenant.id, id);
    return { success: true, data: customer };
  }

  @Patch(':id')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER', 'CASHIER')
  @ApiOperation({ summary: 'Update customer' })
  async update(@Param('id') id: string, @Body() dto: UpdateCustomerDto, @CurrentTenant() tenant: any) {
    const customer = await this.customersService.updateCustomer(tenant.id, id, dto);
    return { success: true, data: customer };
  }

  @Delete(':id')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Delete customer' })
  async delete(@Param('id') id: string, @CurrentTenant() tenant: any) {
    await this.customersService.deleteCustomer(tenant.id, id);
    return { success: true, message: 'Pelanggan dihapus' };
  }

  // ==================== DEBTS ====================

  @Get(':id/debts')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'CASHIER')
  @ApiOperation({ summary: 'Get customer debts' })
  async getDebts(@Param('id') id: string, @CurrentTenant() tenant: any) {
    const debts = await this.customersService.getDebts(tenant.id, id);
    return { success: true, data: debts };
  }

  @Post(':id/pay-debt')
  @RequireTenant()
  @RequireOutlet()
  @Roles('OWNER', 'MANAGER', 'CASHIER')
  @ApiOperation({ summary: 'Pay customer debt' })
  async payDebt(
    @Param('id') customerId: string,
    @Body() dto: PayDebtDto,
    @CurrentTenant() tenant: any,
    @CurrentUser() user: any,
  ) {
    const result = await this.customersService.payDebt(tenant.id, customerId, dto.debtId, dto, user.userId);
    return { success: true, data: result };
  }

  // ==================== LOYALTY ====================

  @Get(':id/tier')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER', 'CASHIER', 'VIEWER')
  @ApiOperation({ summary: 'Get customer tier info' })
  async getTier(@Param('id') id: string, @CurrentTenant() tenant: any) {
    return this.customersService.getCustomerTier(tenant.id, id);
  }

  @Post(':id/add-points')
  @RequireTenant()
  @RequireOutlet()
  @Roles('OWNER', 'MANAGER', 'CASHIER')
  @ApiOperation({ summary: 'Add loyalty points' })
  async addPoints(
    @Param('id') id: string,
    @Body() dto: { points: number; transactionId?: string },
    @CurrentTenant() tenant: any,
    @CurrentOutlet() outlet: any,
  ) {
    await this.customersService.addPoints(tenant.id, id, dto.points, dto.transactionId);
    return { success: true, message: 'Poin ditambahkan' };
  }

  @Post(':id/redeem-points')
  @RequireTenant()
  @RequireOutlet()
  @Roles('OWNER', 'MANAGER', 'CASHIER')
  @ApiOperation({ summary: 'Redeem loyalty points' })
  async redeemPoints(
    @Param('id') id: string,
    @Body() dto: { points: number },
    @CurrentTenant() tenant: any,
    @CurrentOutlet() outlet: any,
  ) {
    await this.customersService.redeemPoints(tenant.id, id, dto.points);
    return { success: true, message: 'Poin ditukarkan' };
  }

  // ==================== IMPORT/EXPORT ====================

  @Post('import')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Import customers from CSV/Excel' })
  async importCustomers(@Body() dto: any, @CurrentTenant() tenant: any) {
    return { success: true, message: 'Import berhasil', data: { imported: 0, failed: 0 } };
  }

  @Get('export')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Export customers to CSV/Excel' })
  async exportCustomers(@CurrentTenant() tenant: any) {
    return { success: true, message: 'Export siap diunduh', downloadUrl: '/api/customers/download/export-xxx.csv' };
  }
}
