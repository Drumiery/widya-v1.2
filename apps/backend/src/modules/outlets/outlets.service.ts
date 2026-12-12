import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationParams, paginate, buildPrismaOrderBy, buildPrismaWhere } from '../../common/utils/pagination';

@Injectable()
export class OutletsService {
  constructor(private prisma: PrismaService) {}

  async createOutlet(tenantId: string, dto: any) {
    const existing = await this.prisma.outlet.findFirst({
      where: { tenantId, code: dto.code },
    });
    if (existing) throw new ConflictException('Kode outlet sudah digunakan');

    // If this is the first outlet, make it main
    const count = await this.prisma.outlet.count({ where: { tenantId } });
    const isMain = count === 0;

    return this.prisma.outlet.create({
      data: { ...dto, tenantId, isMain },
    });
  }

  async findOutlets(tenantId: string, params: any) {
    const { page = 1, limit = 20, sort = 'createdAt', order = 'desc', search } = params;
    const skip = (params.page - 1) * params.limit;

    const where = {
      tenantId,
      ...buildPrismaWhere(search, ['name', 'code', 'address']),
    };

    const [outlets, total] = await Promise.all([
      this.prisma.outlet.findMany({
        where,
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        orderBy: buildPrismaOrderBy({ sort: params.sort, order: params.order }),
        include: {
          _count: { select: { users: true, transactions: true } },
          settings: true,
        },
      }),
      this.prisma.outlet.count({ where }),
    ]);

    return { data: outlets, meta: { total, page: params.page, limit: params.limit, totalPages: Math.ceil(total / params.limit) } };
  }

  async findOutletById(tenantId: string, id: string) {
    const outlet = await this.prisma.outlet.findFirst({
      where: { id, tenantId },
      include: { settings: true, _count: { select: { users: true, transactions: true } } },
    });
    if (!outlet) throw new Error('Outlet tidak ditemukan');
    return outlet;
  }

  async updateOutlet(tenantId: string, id: string, dto: any) {
    const outlet = await this.prisma.outlet.findFirst({ where: { id, tenantId } });
    if (!outlet) throw new Error('Outlet tidak ditemukan');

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
    if (!outlet) throw new Error('Outlet tidak ditemukan');

    if (outlet.isMain) {
      throw new Error('Tidak bisa menghapus outlet utama');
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
    await this.prisma.outlet.updateMany({
      where: { tenantId, isMain: true },
      data: { isMain: false },
    });

    return this.prisma.outlet.update({
      where: { id, tenantId },
      data: { isMain: true },
    });
  }

  // ==================== OUTLET SETTINGS ====================

  async getSettings(outletId: string) {
    let settings = await this.prisma.outletSetting.findUnique({ where: { outletId } });
    if (!settings) {
      settings = await this.prisma.outletSetting.create({ data: { outletId } });
    }
    return settings;
  }

  async updateSettings(outletId: string, dto: any) {
    return this.prisma.outletSetting.upsert({
      where: { outletId },
      update: dto,
      create: { outletId, ...dto },
    });
  }
}