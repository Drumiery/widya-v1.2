import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationParams, paginate, buildPrismaOrderBy, buildPrismaWhere } from '../../common/utils/pagination';

import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { PayDebtDto } from './dto/pay-debt.dto';

@Injectable()
export class CustomersService {
  constructor(private prisma: PrismaService) {}

  // ==================== CUSTOMERS ====================

  async createCustomer(tenantId: string, outletId: string, dto: any) {
    // Check phone/email unique
    if (dto.phone) {
      const existing = await this.prisma.customer.findFirst({
        where: { tenantId, phone: dto.phone },
      });
      if (existing) throw new ConflictException('Nomor telepon sudah terdaftar');
    }

    if (dto.email) {
      const existing = await this.prisma.customer.findFirst({
        where: { tenantId, email: dto.email },
      });
      if (existing) throw new ConflictException('Email sudah terdaftar');
    }

    // Generate customer code
    const count = await this.prisma.customer.count({ where: { tenantId } });
    const code = `CUST-${String(count + 1).padStart(4, '0')}`;

    return this.prisma.customer.create({
      data: { ...dto, tenantId, outletId, code },
    });
  }

  async findCustomers(tenantId: string, params: any, outletId?: string) {
    const page = parseInt(params.page) || 1;
    const limit = parseInt(params.limit) || 20;
    const sort = params.sort || 'createdAt';
    const order = params.order || 'desc';
    const { search, tier, isActive } = params;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (outletId) where.outletId = outletId;
    if (params.tier) where.tier = params.tier;
    if (params.isActive !== undefined) where.isActive = params.isActive === 'true';

    if (params.search) {
      where.OR = [
        { name: { contains: params.search, mode: 'insensitive' } },
        { phone: { contains: params.search, mode: 'insensitive' } },
        { email: { contains: params.search, mode: 'insensitive' } },
        { code: { contains: params.search, mode: 'insensitive' } },
      ];
    }

    const [customers, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sort]: order },
        include: { outlet: { select: { name: true, code: true } } },
      }),
      this.prisma.customer.count({ where }),
    ]);

    return { data: customers, meta: { total, page, limit, totalPages: Math.ceil(total / params.limit) } };
  }

  async findCustomerById(tenantId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id, tenantId },
      include: { outlet: true, debts: { orderBy: { createdAt: 'desc' } } },
    });

    if (!customer) throw new NotFoundException('Pelanggan tidak ditemukan');
    return customer;
  }

  async updateCustomer(tenantId: string, id: string, dto: any) {
    const customer = await this.prisma.customer.findFirst({ where: { id, tenantId } });
    if (!customer) throw new NotFoundException('Pelanggan tidak ditemukan');

    if (dto.phone && dto.phone !== customer.phone) {
      const existing = await this.prisma.customer.findFirst({
        where: { tenantId, phone: dto.phone, NOT: { id } },
      });
      if (existing) throw new ConflictException('Nomor telepon sudah terdaftar');
    }

    if (dto.email && dto.email !== customer.email) {
      const existing = await this.prisma.customer.findFirst({
        where: { tenantId, email: dto.email, NOT: { id } },
      });
      if (existing) throw new ConflictException('Email sudah terdaftar');
    }

    return this.prisma.customer.update({
      where: { id, tenantId },
      data: dto,
    });
  }

  async deleteCustomer(tenantId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({ where: { id, tenantId } });
    if (!customer) throw new NotFoundException('Pelanggan tidak ditemukan');

    // Check for active debts
    const activeDebts = await this.prisma.customerDebt.count({
      where: { customerId: id, status: { in: ['UNPAID', 'PARTIAL', 'OVERDUE'] } },
    });

    if (activeDebts > 0) {
      throw new BadRequestException('Pelanggan masih memiliki hutang aktif');
    }

    await this.prisma.customer.delete({ where: { id, tenantId } });
    return { success: true };
  }

  // ==================== DEBTS ====================

  async getDebts(tenantId: string, customerId: string) {
    return this.prisma.customerDebt.findMany({
      where: { tenantId, customerId },
      include: { payments: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async payDebt(tenantId: string, customerId: string, debtId: string, dto: PayDebtDto, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      // Lock the debt row with FOR UPDATE to prevent race conditions
      const debtRows = await tx.$queryRaw`
        SELECT * FROM "CustomerDebt"
        WHERE id = ${debtId} AND "tenantId" = ${tenantId} AND "customerId" = ${customerId}
        FOR UPDATE
      `;
      const debt = debtRows[0];
      if (!debt) throw new NotFoundException('Hutang tidak ditemukan');
      if (debt.status === 'PAID') throw new BadRequestException('Hutang sudah lunas');
      if (dto.amount > Number(debt.remaining)) throw new BadRequestException('Jumlah pembayaran melebihi sisa hutang');

      const newRemaining = Number(debt.remaining) - dto.amount;
      const newStatus = newRemaining <= 0 ? 'PAID' : newRemaining < Number(debt.amount) ? 'PARTIAL' : 'UNPAID';

      // Sequential operations to ensure consistency
      const updatedDebt = await tx.customerDebt.update({
        where: { id: debtId },
        data: { remaining: newRemaining, status: newStatus, paidAt: newStatus === 'PAID' ? new Date() : null },
      });

      const payment = await tx.debtPayment.create({
        data: {
          debtId,
          amount: dto.amount,
          method: dto.method,
          reference: dto.reference,
          notes: dto.notes,
          userId,
        },
      });

      // Update customer total debt
      await tx.customer.update({
        where: { id: customerId },
        data: { currentDebt: { decrement: dto.amount } },
      });

      return { debt: updatedDebt, payment };
    });
  }

  async getDebtSummary(tenantId: string) {
    const [totalDebt, overdueDebt, byStatus] = await Promise.all([
      this.prisma.customerDebt.aggregate({
        where: { tenantId, status: { in: ['UNPAID', 'PARTIAL', 'OVERDUE'] } },
        _sum: { remaining: true },
      }),
      this.prisma.customerDebt.aggregate({
        where: { tenantId, status: 'OVERDUE' },
        _sum: { remaining: true },
        _count: true,
      }),
      this.prisma.customerDebt.groupBy({
        by: ['status'],
        where: { tenantId },
        _sum: { remaining: true },
        _count: true,
      }),
    ]);

    return {
      totalOutstanding: totalDebt._sum.remaining || 0,
      overdueAmount: overdueDebt._sum.remaining || 0,
      overdueCount: overdueDebt._count,
      byStatus,
    };
  }

  // ==================== LOYALTY ====================

  async addPoints(tenantId: string, customerId: string, points: number, transactionId?: string) {
    return this.prisma.customer.update({
      where: { id: customerId, tenantId },
      data: {
        points: { increment: points },
        totalSpent: { increment: 0 },
      },
    });
  }

  async redeemPoints(tenantId: string, customerId: string, points: number) {
    const customer = await this.prisma.customer.findFirst({ where: { id: customerId, tenantId } });
    if (!customer) throw new NotFoundException('Pelanggan tidak ditemukan');
    if (customer.points < points) throw new BadRequestException('Poin tidak mencukupi');

    return this.prisma.customer.update({
      where: { id: customerId, tenantId },
      data: { points: { decrement: points } },
    });
  }

  async getCustomerTier(tenantId: string, customerId: string) {
    const customer = await this.prisma.customer.findFirst({ where: { id: customerId, tenantId } });
    if (!customer) throw new NotFoundException('Pelanggan tidak ditemukan');

    const tiers = {
      REGULAR: { minSpent: 0, discount: 0 },
      SILVER: { minSpent: 5000000, discount: 2 },
      GOLD: { minSpent: 20000000, discount: 5 },
      PLATINUM: { minSpent: 50000000, discount: 10 },
      VIP: { minSpent: 100000000, discount: 15 },
    };

    const currentTier = customer.tier;
    const nextTier = Object.entries(tiers).find(([_, v]) => v.minSpent > Number(customer.totalSpent));
    const progress = nextTier
      ? ((Number(customer.totalSpent) - tiers[currentTier].minSpent) / (nextTier[1].minSpent - tiers[currentTier].minSpent)) * 100
      : 100;

    return {
      currentTier: customer.tier,
      currentDiscount: tiers[currentTier].discount,
      totalSpent: customer.totalSpent,
      points: customer.points,
      nextTier: nextTier?.[0],
      nextTierDiscount: nextTier?.[1].discount,
      progress: Math.min(100, Math.max(0, progress)),
    };
  }
}
