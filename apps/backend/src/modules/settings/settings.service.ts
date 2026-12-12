import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}

  // ==================== OUTLET SETTINGS ====================

  async getOutletSettings(outletId: string) {
    let settings = await this.prisma.outletSetting.findUnique({ where: { outletId } });
    if (!settings) {
      settings = await this.prisma.outletSetting.create({ data: { outletId } });
    }
    return settings;
  }

  async updateOutletSettings(outletId: string, dto: any) {
    return this.prisma.outletSetting.upsert({
      where: { outletId },
      update: dto,
      create: { outletId, ...dto },
    });
  }

  // ==================== TENANT SETTINGS ====================

  async getTenantSettings(tenantId: string) {
    const settings = await this.prisma.tenantSetting.findMany({
      where: { tenantId },
    });
    return settings.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {});
  }

  async updateTenantSetting(tenantId: string, key: string, value: any) {
    return this.prisma.tenantSetting.upsert({
      where: { tenantId_key: { tenantId, key } },
      update: { value },
      create: { tenantId, key, value },
    });
  }

  // ==================== SYSTEM SETTINGS ====================

  async getSystemSettings(publicOnly = false) {
    const where = publicOnly ? { isPublic: true } : {};
    const settings = await this.prisma.systemSetting.findMany({ where });
    return settings.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {});
  }

  async updateSystemSetting(key: string, value: any, description?: string, isPublic = false) {
    return this.prisma.systemSetting.upsert({
      where: { key },
      update: { value, description, isPublic },
      create: { key, value, description, isPublic },
    });
  }

  // ==================== DEFAULT SETTINGS ====================

  async getDefaultSettings() {
    return {
      // Tax
      taxEnabled: false,
      taxRate: 11,
      taxInclusive: false,
      taxNumber: null,

      // Receipt
      receiptHeader: 'TOKO MAKMUR JAYA',
      receiptFooter: 'Terima kasih telah berbelanja',
      autoPrint: true,
      printerType: 'THERMAL',
      printerConfig: { ip: '192.168.1.100', port: 9100 },

      // Currency
      currency: 'IDR',
      decimalPlaces: 0,
      dateFormat: 'DD/MM/YYYY',

      // Features
      enableCredit: true,
      enableLoyalty: false,
      lowStockAlert: true,

      // Business
      businessName: 'Widya POS',
      businessAddress: '',
      businessPhone: '',
      businessEmail: '',
    };
  }
}