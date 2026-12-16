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

import { OutletsService } from './outlets.service';
import { JwtTenantGuard } from '../../common/guards/jwt-tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant, CurrentTenant, CurrentOutlet, CurrentUser } from '../../common/decorators';

@ApiTags('Outlets')
@ApiBearerAuth()
@UseGuards(JwtTenantGuard, RolesGuard)
@Controller('outlets')
export class OutletsController {
  constructor(private outletsService: OutletsService) {}

  @Post()
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Create outlet' })
  async createOutlet(@Body() dto: any, @CurrentTenant() tenant: any) {
    const outlet = await this.outletsService.createOutlet(tenant.id, dto);
    return { success: true, data: outlet };
  }

  @Get()
  @RequireTenant()
  @Roles('OWNER', 'MANAGER', 'CASHIER', 'VIEWER')
  @ApiOperation({ summary: 'List outlets' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async findOutlets(@Query() params: any, @CurrentTenant() tenant: any) {
    return this.outletsService.findOutlets(tenant.id, params);
  }

  @Get(':id')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER', 'CASHIER', 'VIEWER')
  @ApiOperation({ summary: 'Get outlet by ID' })
  async findById(@Param('id') id: string, @CurrentTenant() tenant: any) {
    const outlet = await this.outletsService.findOutletById(tenant.id, id);
    return { success: true, data: outlet };
  }

  @Patch(':id')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Update outlet' })
  async update(@Param('id') id: string, @Body() dto: any, @CurrentTenant() tenant: any) {
    const outlet = await this.outletsService.updateOutlet(tenant.id, id, dto);
    return { success: true, data: outlet };
  }

  @Delete(':id')
  @RequireTenant()
  @Roles('OWNER')
  @ApiOperation({ summary: 'Delete outlet' })
  async delete(@Param('id') id: string, @CurrentTenant() tenant: any) {
    await this.outletsService.deleteOutlet(tenant.id, id);
    return { success: true, message: 'Outlet dihapus' };
  }

  @Patch(':id/set-main')
  @RequireTenant()
  @Roles('OWNER')
  @ApiOperation({ summary: 'Set as main outlet' })
  async setMain(@Param('id') id: string, @CurrentTenant() tenant: any) {
    const outlet = await this.outletsService.setMainOutlet(tenant.id, id);
    return { success: true, data: outlet };
  }

  // ==================== OUTLET SETTINGS ====================

  @Get(':id/settings')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER', 'CASHIER', 'VIEWER')
  @ApiOperation({ summary: 'Get outlet settings' })
  async getSettings(@Param('id') id: string) {
    const settings = await this.outletsService.getSettings(id);
    return { success: true, data: settings };
  }

  @Patch(':id/settings')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Update outlet settings (tax, receipt, printer, etc)' })
  async updateSettings(@Param('id') id: string, @Body() dto: any) {
    const settings = await this.outletsService.updateSettings(id, dto);
    return { success: true, data: settings };
  }
}
