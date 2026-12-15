import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DateRangeParams, parseDateRange } from '../../common/utils/date-range';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  // ==================== DAILY SALES REPORT ====================

  async getDailySalesReport(tenantId: string, outletId: string, date: Date) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    const where = { tenantId, outletId, createdAt: { gte: start, lte: end }, status: 'COMPLETED' as const };

    const [transactions, stats] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        include: { payments: true, items: { include: { variant: { include: { product: true } } } }, customer: true },
      }),
      this.prisma.transaction.aggregate({
        where,
        _sum: { total: true, subtotal: true, taxAmount: true, discountAmount: true },
        _count: true,
      }),
    ]);

    const paymentBreakdown = transactions.reduce((acc, t) => {
      for (const p of t.payments) {
        acc[p.method] = (acc[p.method] || 0) + Number(p.amount);
      }
      return acc;
    }, {} as Record<string, number>);

    const topProducts = transactions.flatMap((t) => t.items).reduce((acc, item) => {
      const key = `${item.productName} ${item.variantName || ''}`.trim();
      acc[key] = (acc[key] || 0) + Number(item.quantity);
      return acc;
    }, {} as Record<string, number>);

    return {
      date: start,
      summary: {
        totalTransactions: stats._count,
        totalSales: stats._sum.total ? Number(stats._sum.total) : 0,
        totalSubtotal: stats._sum.subtotal ? Number(stats._sum.subtotal) : 0,
        totalDiscount: stats._sum.discountAmount ? Number(stats._sum.discountAmount) : 0,
        totalTax: stats._sum.taxAmount ? Number(stats._sum.taxAmount) : 0,
      },
      paymentBreakdown,
      topProducts: Object.entries(topProducts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .map(([name, qty]) => ({ name, quantity: qty })),
      transactions: transactions.map((t) => ({
        receiptNumber: t.receiptNumber,
        total: t.total,
        payments: t.payments.map((p) => ({ method: p.method, amount: p.amount })),
        customer: t.customer?.name,
        createdAt: t.createdAt,
      })),
    };
  }

  // ==================== SALES REPORT (PERIOD) ====================

  async getSalesReport(tenantId: string, params: any, outletId?: string) {
    const { start, end } = parseDateRange(params);

    const where: any = { tenantId, createdAt: { gte: start, lte: end }, status: 'COMPLETED' };
    if (outletId) where.outletId = outletId;

    const [transactions, stats] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        include: { payments: true, items: true, outlet: true },
      }),
      this.prisma.transaction.aggregate({
        where,
        _sum: { total: true, subtotal: true, taxAmount: true, discountAmount: true },
        _count: true,
      }),
    ]);

    const dailySales = transactions.reduce((acc, t) => {
      const day = t.createdAt.toISOString().split('T')[0];
      if (!acc[day]) acc[day] = { date: day, total: 0, count: 0 };
      acc[day].total += Number(t.total);
      acc[day].count += 1;
      return acc;
    }, {} as Record<string, { date: string; total: number; count: number }>);

    const paymentBreakdown = transactions.reduce((acc, t) => {
      for (const p of t.payments) {
        acc[p.method] = (acc[p.method] || 0) + Number(p.amount);
      }
      return acc;
    }, {} as Record<string, number>);

    return {
      period: { start, end },
      summary: {
        totalTransactions: stats._count,
        totalSales: stats._sum.total ? Number(stats._sum.total) : 0,
        totalSubtotal: stats._sum.subtotal ? Number(stats._sum.subtotal) : 0,
        totalDiscount: stats._sum.discountAmount ? Number(stats._sum.discountAmount) : 0,
        totalTax: stats._sum.taxAmount ? Number(stats._sum.taxAmount) : 0,
        avgTransaction: stats._count && stats._sum.total ? Number(stats._sum.total) / stats._count : 0,
      },
      dailySales: Object.values(dailySales).sort((a, b) => a.date.localeCompare(b.date)),
      paymentBreakdown,
    };
  }

  // ==================== STOCK REPORT ====================

  async getStockReport(tenantId: string, outletId?: string) {
    const where: any = { tenantId };
    if (outletId) where.outletId = outletId;

    const [totalProducts, totalStock, lowStock, outOfStock, totalValue, movements] = await Promise.all([
      this.prisma.stock.count({ where: { tenantId, ...(outletId && { outletId }) } }),
      this.prisma.stock.aggregate({
        where: { tenantId, ...(outletId && { outletId }) },
        _sum: { quantity: true },
      }),
      this.prisma.stock.count({
        where: { tenantId, quantity: { lte: this.prisma.stock.fields.minQuantity }, ...(outletId && { outletId }) },
      }),
      this.prisma.stock.count({
        where: { tenantId, quantity: { lte: 0 }, ...(outletId && { outletId }) },
      }),
      this.prisma.stock.findMany({
        where: { tenantId, ...(outletId && { outletId }) },
        include: { variant: { select: { costPrice: true } } },
      }),
      this.prisma.stockMovement.findMany({
        where: { tenantId, ...(outletId && { outletId }) },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: { variant: { include: { product: true } }, outlet: true, user: true },
      }),
    ]);

    const totalStockValue = totalValue.reduce((sum, s) => {
      const costPrice = Number(s.variant.costPrice || 0);
      return sum + Number(s.quantity) * costPrice;
    }, 0);

    const lowStockItems = await this.prisma.stock.findMany({
      where: { tenantId, quantity: { lte: this.prisma.stock.fields.minQuantity }, ...(outletId && { outletId }) },
      include: { variant: { include: { product: true } }, outlet: true },
    });

    const outOfStockItems = await this.prisma.stock.findMany({
      where: { tenantId, quantity: { lte: 0 }, ...(outletId && { outletId }) },
      include: { variant: { include: { product: true } }, outlet: true },
    });

    return {
      summary: {
        totalProducts: totalValue.length,
        totalQuantity: totalStock._sum.quantity ? Number(totalStock._sum.quantity) : 0,
        lowStockCount: lowStock,
        outOfStockCount: outOfStock,
        totalStockValue,
      },
      lowStockItems: lowStockItems.slice(0, 20),
      outOfStockItems: outOfStockItems.slice(0, 20),
      recentMovements: movements.slice(0, 50),
    };
  }

  // ==================== CUSTOMER REPORT ====================

  async getCustomerReport(tenantId: string, params: any) {
    const { start, end } = parseDateRange(params);

    const where = { tenantId, createdAt: { gte: start, lte: end } };

    const [customers, stats, topCustomers] = await Promise.all([
      this.prisma.customer.count({ where: { tenantId } }),
      this.prisma.transaction.aggregate({
        where: { tenantId, createdAt: { gte: start, lte: end }, status: 'COMPLETED' },
        _sum: { total: true },
        _count: true,
      }),
      this.prisma.customer.findMany({
        where: { tenantId },
        include: { _count: { select: { transactions: true } } },
        orderBy: { totalSpent: 'desc' },
        take: 20,
      }),
    ]);

    const newCustomers = await this.prisma.customer.count({
      where: { tenantId, createdAt: { gte: start, lte: end } },
    });

    const tierDistribution = await this.prisma.customer.groupBy({
      by: ['tier'],
      where: { tenantId },
      _count: true,
    });

    return {
      period: { start, end },
      summary: {
        totalCustomers: customers,
        newCustomers,
        totalRevenue: stats._sum.total ? Number(stats._sum.total) : 0,
        totalTransactions: stats._count,
      },
      tierDistribution: tierDistribution.map((t) => ({ tier: t.tier, count: t._count })),
      topCustomers: topCustomers.map((c) => ({
        name: c.name,
        code: c.code,
        phone: c.phone,
        tier: c.tier,
        totalSpent: c.totalSpent,
        totalOrders: c._count.transactions,
        points: c.points,
      })),
    };
  }

  // ==================== TAX REPORT (PPN) ====================

  async getTaxReport(tenantId: string, params: any, outletId?: string) {
    const { start, end } = parseDateRange(params);

    const where: any = { tenantId, status: 'COMPLETED', taxEnabled: true, createdAt: { gte: start, lte: end } };
    if (outletId) where.outletId = outletId;

    const transactions = await this.prisma.transaction.findMany({
      where,
      include: { customer: true, outlet: true },
    });

    const ppnIn = transactions.reduce((sum, t) => sum + Number(t.taxAmount), 0);
    const ppnOut = transactions.reduce((sum, t) => sum + Number(t.taxAmount), 0); // Simplified

    const byOutlet = transactions.reduce((acc, t) => {
      const code = t.outlet.code;
      if (!acc[code]) acc[code] = { outlet: t.outlet.name, ppnIn: 0, ppnOut: 0, transactions: 0 };
      acc[code].ppnIn += Number(t.taxAmount);
      acc[code].ppnOut += Number(t.taxAmount);
      acc[code].transactions += 1;
      return acc;
    }, {} as Record<string, any>);

    return {
      period: { start, end },
      summary: {
        totalTransactions: transactions.length,
        totalPPNIn: ppnIn,
        totalPPNOut: ppnOut,
        netPPN: ppnOut - ppnIn,
      },
      byOutlet: Object.values(byOutlet),
      transactions: transactions.map((t) => ({
        receiptNumber: t.receiptNumber,
        date: t.createdAt,
        outlet: t.outlet?.name,
        customer: t.customer?.name,
        taxNumber: t.taxNumber,
        subtotal: t.subtotal,
        taxAmount: t.taxAmount,
        total: t.total,
      })),
    };
  }

  // ==================== CASH SESSION REPORT ====================

  async getCashSessionReport(tenantId: string, outletId: string, params: any) {
    const { start, end } = parseDateRange(params);

    const sessions = await this.prisma.cashSession.findMany({
      where: {
        tenantId,
        outletId,
        openedAt: { gte: start, lte: end },
      },
      include: { user: { select: { fullName: true } } },
      orderBy: { openedAt: 'desc' },
    });

    return {
      period: { start, end },
      sessions: sessions.map((s) => ({
        id: s.id,
        user: s.user.fullName,
        openingAmount: s.openingAmount,
        expectedAmount: s.expectedCash,
        actualAmount: s.actualCash,
        discrepancy: s.discrepancy,
        status: s.status,
        openedAt: s.openedAt,
        closedAt: s.closedAt,
      })),
      summary: {
        totalSessions: sessions.length,
        totalOpening: sessions.reduce((sum, s) => sum + Number(s.openingAmount), 0),
        totalExpected: sessions.reduce((sum, s) => sum + Number(s.expectedCash), 0),
        totalActual: sessions.reduce((sum, s) => sum + Number(s.actualCash || 0), 0),
        totalDiscrepancy: sessions.reduce((sum, s) => sum + Number(s.discrepancy || 0), 0),
      },
    };
  }

  // ==================== EXPORT ====================

  async exportReport(type: string, params: any, tenantId: string, outletId?: string) {
    let data: any;

    switch (type) {
      case 'sales':
        data = await this.getSalesReport(tenantId, params, outletId);
        break;
      case 'stock':
        data = await this.getStockReport(tenantId, outletId);
        break;
      case 'customers':
        data = await this.getCustomerReport(tenantId, params);
        break;
      case 'tax':
        data = await this.getTaxReport(tenantId, params, outletId);
        break;
      case 'cash':
        data = await this.getCashSessionReport(tenantId, params.outletId || outletId, params);
        break;
      default:
        throw new Error('Tipe laporan tidak valid');
    }

    // In real implementation, generate CSV/Excel here
    return {
      success: true,
      message: 'Laporan siap diunduh',
      downloadUrl: `/api/reports/download/${type}-${Date.now()}.csv`,
      data,
    };
  }
}
