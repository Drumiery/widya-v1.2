import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateOutletDto, UpdateOutletDto } from './dto';
import { buildPrismaWhere, buildPrismaOrderBy } from '../../common/utils/prisma-helpers';

@Injectable()
export class OutletsService {
  constructor(private prisma: PrismaService) {}

  async createOutlet(tenantId: string, dto: CreateOutletDto) {
    const count = await this.prisma.outlet.count({ where: { tenantId } });
    const isMain = count === 0;

    return this.prisma.outlet.create({
      data: { ...dto, tenantId, isMain },
    });
  }

  async findOutlets(tenantId: string, params: any) {
    const page = parseInt(params.page) || 1;
    const limit = parseInt(params.limit) || 20;
    const skip = (page - 1) * limit;
    const sort = params.sort || 'createdAt';
    const order = params.order || 'desc';
    const { search } = params;

    const where = {
      tenantId,
      ...buildPrismaWhere(search, ['name', 'code', 'address']),
    };

    const [outlets, total] = await Promise.all([
      this.prisma.outlet.findMany({
        where,
        skip,
        take: limit,
        orderBy: buildPrismaOrderBy({ sort, order }),
        include: {
          _count: { select: { users: true, transactions: true } },
          settings: true,
        },
      }),
      this.prisma.outlet.count({ where }),
    ]);

    return { data: outlets, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async findOutletById(tenantId: string, id: string) {
    const outlet = await this.prisma.outlet.findFirst({
      where: { id, tenantId },
      include: { settings: true, _count: { select: { users: true, transactions: true } } },
    });
    if (!outlet) throw new NotFoundException('Outlet tidak ditemukan');
    return outlet;
  }

  async updateOutlet(tenantId: string, id: string, dto: UpdateOutletDto) {
    const outlet = await this.prisma.outlet.findFirst({ where: { id, tenantId } });
    if (!outlet) throw new NotFoundException('Outlet tidak ditemukan');

    if (dto.code && dto.code !== outlet.code) {
      const existing = await this.prisma.outlet.findFirst({
        where: { tenantId, code: dto.code, NOT: { id } },
      });
      if (existing) throw new ConflictException('Kode outlet sudah digunakan');
    }

    return this.prisma.outlet.update({
      where: { id, tenantId },
      data: dto,
    });
  }

  async deleteOutlet(tenantId: string, id: string) {
    const outlet = await this.prisma.outlet.findFirst({ where: { id, tenantId } });
    if (!outlet) throw new NotFoundException('Outlet tidak ditemukan');

    if (outlet.isMain) {
      throw new BadRequestException('Tidak bisa menghapus outlet utama');
    }

    // Check for transactions
    const hasTransactions = await this.prisma.transaction.count({ where: { outletId: id } });
    if (hasTransactions > 0) {
      // Soft delete
      return this.prisma.outlet.update({ where: { id, tenantId }, data: { isActive: false } });
    }

    await this.prisma.outlet.delete({ where: { id, tenantId } });
    return { success: true };
  }

  async setMainOutlet(tenantId: string, id: string) {
    await this.prisma.outlet.updateMany({ where: { tenantId, isMain: true }, data: { isMain: false } });
    await this.prisma.outlet.update({ where: { id, tenantId }, data: { isMain: true } });
    return { success: true };
  }

  // Settings
  async getSettings(tenantId: string, outletId: string) {
    let settings = await this.prisma.outletSettings.findFirst({ where: { tenantId, outletId } });
    if (!settings) {
      settings = await this.prisma.outletSettings.create({
        data: { tenantId, outletId, receiptFooter: 'Terima kasih', taxRate: 0.11 },
      });
    }
    return settings;
  }

  async updateSettings(tenantId: string, outletId: string, dto: any) {
    return this.prisma.outletSettings.upsert({
      where: { tenantId_outletId: { tenantId, outletId } },
      update: dto,
      create: { tenantId, outletId, ...dto },
    });
  }
}
