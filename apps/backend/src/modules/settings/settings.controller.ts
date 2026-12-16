import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

import { SettingsService } from './settings.service';
import { JwtTenantGuard } from '../../common/guards/jwt-tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant, RequireOutlet } from '../../common/decorators';

@ApiTags('Settings')
@ApiBearerAuth()
@UseGuards(JwtTenantGuard, RolesGuard)
@Controller('settings')
export class SettingsController {
  constructor(private settingsService: SettingsService) {}

  // ==================== OUTLET SETTINGS ====================

  @Get('outlet')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get current outlet settings' })
  async getOutletSettings(@Req() req: any) {
    const settings = await this.settingsService.getOutletSettings(req.outlet.id);
    return { success: true, data: settings };
  }

  @Patch('outlet')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Update outlet settings (tax, receipt, printer, etc)' })
  async updateOutletSettings(@Body() dto: any, @Req() req: any) {
    const settings = await this.settingsService.updateOutletSettings(req.outlet.id, dto);
    return { success: true, data: settings };
  }

  @Get('tax')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get tax settings (on/off, rate, inclusive)' })
  async getTaxSettings(@Req() req: any) {
    const settings = await this.settingsService.getOutletSettings(req.outlet.id);
    return {
      success: true,
      data: {
        taxEnabled: settings.taxEnabled,
        taxRate: settings.taxRate,
        taxInclusive: settings.taxInclusive,
        taxNumber: settings.taxNumber,
      },
    };
  }

  @Patch('tax')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Update tax settings (enable/disable, rate, inclusive)' })
  async updateTaxSettings(
    @Body() dto: { taxEnabled?: boolean; taxRate?: number; taxInclusive?: boolean; taxNumber?: string },
    @Req() req: any,
  ) {
    const settings = await this.settingsService.updateOutletSettings(req.outlet.id, dto);
    return {
      success: true,
      data: {
        taxEnabled: settings.taxEnabled,
        taxRate: settings.taxRate,
        taxInclusive: settings.taxInclusive,
        taxNumber: settings.taxNumber,
      },
    };
  }

  @Get('receipt')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Get receipt settings' })
  async getReceiptSettings(@Req() req: any) {
    const settings = await this.settingsService.getOutletSettings(req.outlet.id);
    return {
      success: true,
      data: {
        receiptHeader: settings.receiptHeader,
        receiptFooter: settings.receiptFooter,
        autoPrint: settings.autoPrint,
        printerType: settings.printerType,
        printerConfig: settings.printerConfig,
      },
    };
  }

  @Patch('receipt')
  @RequireTenant()
  @RequireOutlet()
  @ApiOperation({ summary: 'Update receipt settings' })
  async updateReceiptSettings(
    @Body() dto: { receiptHeader?: string; receiptFooter?: string; autoPrint?: boolean; printerType?: string; printerConfig?: any },
    @Req() req: any,
  ) {
    const settings = await this.settingsService.updateOutletSettings(req.outlet.id, dto);
    return {
      success: true,
      data: {
        receiptHeader: settings.receiptHeader,
        receiptFooter: settings.receiptFooter,
        autoPrint: settings.autoPrint,
        printerType: settings.printerType,
        printerConfig: settings.printerConfig,
      },
    };
  }

  // ==================== TENANT SETTINGS ====================

  @Get('tenant')
  @RequireTenant()
  @ApiOperation({ summary: 'Get tenant settings' })
  async getTenantSettings(@Req() req: any) {
    const settings = await this.settingsService.getTenantSettings(req.tenant.id);
    return { success: true, data: settings };
  }

  @Patch('tenant/:key')
  @RequireTenant()
  @ApiOperation({ summary: 'Update tenant setting' })
  async updateTenantSetting(@Param('key') key: string, @Body('value') value: any, @Req() req: any) {
    const setting = await this.settingsService.updateTenantSetting(req.tenant.id, key, value);
    return { success: true, data: setting };
  }

  // ==================== SYSTEM SETTINGS ====================

  @Get('system')
  @ApiOperation({ summary: 'Get public system settings' })
  async getSystemSettings() {
    const settings = await this.settingsService.getSystemSettings(true);
    return { success: true, data: settings };
  }

  @Get('defaults')
  @ApiOperation({ summary: 'Get default settings template' })
  async getDefaults() {
    const defaults = await this.settingsService.getDefaultSettings();
    return { success: true, data: defaults };
  }
}