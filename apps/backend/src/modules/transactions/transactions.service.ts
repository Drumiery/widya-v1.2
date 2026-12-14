import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationParams, paginate, buildPrismaOrderBy } from '../../common/utils/pagination';

import { CreateTransactionDto } from './dto/create-transaction.dto';
import { RefundTransactionDto } from './dto/refund-transaction.dto';

@Injectable()
export class TransactionsService {
  constructor(private prisma: PrismaService) {}

  // ==================== TRANSACTION CREATION (POS) ====================

  async createTransaction(tenantId: string, outletId: string, userId: string, dto: any) {
    const { items, payments, customerId, discountAmount = 0, discountReason, notes } = dto;

    if (!items || items.length === 0) throw new Error('Item transaksi tidak boleh kosong');
    if (!payments || payments.length === 0) throw new Error('Pembayaran tidak boleh kosong');

    // Get outlet settings for tax
    const outletSetting = await this.prisma.outletSetting.findUnique({
      where: { outletId },
    });

    const taxEnabled = outletSetting?.taxEnabled || false;
    const taxRate = Number(outletSetting?.taxRate || 11);
    const taxInclusive = outletSetting?.taxInclusive || false;

    // Validate items and calculate totals
    let subtotal = 0;
    const transactionItems = [];

    for (const item of dto.items) {
      const variant = await this.prisma.variant.findFirst({
        where: { id: item.variantId, tenantId },
        include: { product: true },
      });
      if (!variant) throw new Error(`Varian ${item.variantId} tidak ditemukan`);

      const stock = await this.prisma.stock.findFirst({
        where: { tenantId, variantId: item.variantId, outletId },
      });
      if (!stock || Number(stock.quantity) < item.quantity) {
        throw new Error(`Stock tidak mencukupi untuk ${variant.product.name} ${variant.name}`);
      }

      const price = item.price || Number(variant.price);
      const itemSubtotal = price * item.quantity;
      const itemDiscount = item.discount || 0;
      const itemTotal = itemSubtotal - itemDiscount;

      subtotal += itemTotal;

      transactionItems.push({
        tenantId,
        productId: variant.productId,
        variantId: variant.id,
        productName: variant.product.name,
        variantName: variant.name,
        sku: variant.sku,
        barcode: variant.barcode,
        unit: variant.product.baseUnit,
        quantity: item.quantity,
        price,
        originalPrice: Number(variant.price),
        discount: itemDiscount,
        discountType: item.discountType || 'NONE',
        taxRate: taxEnabled ? taxRate : 0,
        taxAmount: taxEnabled ? (itemTotal * taxRate) / (taxInclusive ? (100 + taxRate) : 100) : 0,
        total: itemTotal,
      });
    }

    // Apply transaction-level discount
    const discountTotal = Math.min(dto.discountAmount || 0, subtotal);
    const afterDiscount = subtotal - discountTotal;

    // Calculate tax
    const taxAmount = taxEnabled
      ? taxInclusive
        ? (afterDiscount * taxRate) / (100 + taxRate)
        : (afterDiscount * taxRate) / 100
      : 0;

    const total = afterDiscount + taxAmount;

    // Validate payments
    const paymentTotal = dto.payments.reduce((sum: number, p: any) => sum + p.amount, 0);
    if (paymentTotal < total) {
      throw new Error(`Total pembayaran (${paymentTotal}) kurang dari total (${total})`);
    }

    const changeAmount = paymentTotal - total;

    // Generate receipt number
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
    const count = await this.prisma.transaction.count({
      where: {
        tenantId,
        outletId,
        createdAt: {
          gte: new Date(today.setHours(0, 0, 0, 0)),
          lt: new Date(today.setHours(23, 59, 59, 999)),
        },
      },
    });
    const receiptNumber = `${dto.type === 'RETURN' ? 'RET' : 'TRX'}-${dateStr}-${String(count + 1).padStart(4, '0')}`;

    // Create transaction in transaction
    const transaction = await this.prisma.$transaction(async (tx) => {
      // Create transaction
      const transaction = await tx.transaction.create({
        data: {
          tenantId,
          outletId,
          userId: dto.userId,
          customerId: dto.customerId,
          receiptNumber,
          subtotal,
          discountAmount: discountTotal,
          discountReason: dto.discountReason,
          taxAmount,
          taxRate: taxEnabled ? taxRate : 0,
          taxEnabled,
          taxNumber: dto.taxNumber,
          serviceAmount: dto.serviceAmount || 0,
          serviceRate: dto.serviceRate || 0,
          roundingAmount: dto.roundingAmount || 0,
          total,
          paidAmount: paymentTotal,
          changeAmount,
          status: 'COMPLETED',
          type: dto.type || 'SALE',
          notes: dto.notes,
          items: { create: transactionItems },
          payments: { create: dto.payments.map((p: any) => ({ ...p, tenantId })) },
        },
        include: { items: true, payments: true, customer: true, user: true, outlet: true },
      });

      // Update stock for each item
      for (const item of dto.items) {
        await tx.stock.updateMany({
          where: { tenantId: item.tenantId, variantId: item.variantId, outletId: item.outletId },
          data: { quantity: { decrement: item.quantity } },
        });

        // Create stock movement
        await tx.stockMovement.create({
          data: {
            tenantId: item.tenantId,
            outletId: item.outletId,
            variantId: item.variantId,
            type: 'SALE',
            quantity: item.quantity,
            previousQty: 0,
            newQty: 0,
            reference: dto.receiptNumber,
            userId: dto.userId,
          },
        });
      }

      // Create customer debt if payment method is CREDIT
      const creditPayments = dto.payments.filter((p: any) => p.method === 'CREDIT');
      for (const payment of creditPayments) {
        if (dto.customerId) {
          await tx.customerDebt.create({
            data: {
              tenantId: item.tenantId,
              customerId: dto.customerId,
              transactionId: transaction.id,
              amount: payment.amount,
              remaining: payment.amount,
              dueDate: payment.dueDate ? new Date(payment.dueDate) : null,
              status: 'UNPAID',
            },
          });

          // Update customer debt totals
          await tx.customer.update({
            where: { id: dto.customerId },
            data: {
              currentDebt: { increment: payment.amount },
              totalSpent: { increment: payment.amount },
              totalOrders: { increment: 1 },
              lastOrderAt: new Date(),
            },
          });
        }
      }

      // Update customer stats for non-credit payments
      if (dto.customerId) {
        const nonCreditTotal = dto.payments
          .filter((p: any) => p.method !== 'CREDIT')
          .reduce((sum: number, p: any) => sum + p.amount, 0);

        if (nonCreditTotal > 0) {
          await tx.customer.update({
            where: { id: dto.customerId },
            data: {
              totalSpent: { increment: nonCreditTotal },
              totalOrders: { increment: 1 },
              lastOrderAt: new Date(),
            },
          });
        }
      }

      return transaction;
    });

    return transaction;
  }

  // ==================== TRANSACTION QUERIES ====================

  async findTransactions(tenantId: string, params: any, outletId?: string) {
    const { page = 1, limit = 20, sort = 'createdAt', order = 'desc', search, status, type, startDate, endDate } = params;
    const skip = (params.page - 1) * params.limit;

    const where: any = { tenantId };
    if (outletId) where.outletId = outletId;
    if (params.status) where.status = params.status;
    if (params.type) where.type = params.type;

    if (params.startDate || params.endDate) {
      where.createdAt = {};
      if (params.startDate) where.createdAt.gte = new Date(params.startDate);
      if (params.endDate) {
        const end = new Date(params.endDate);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    if (params.search) {
      where.OR = [
        { receiptNumber: { contains: params.search, mode: 'insensitive' } },
        { customer: { name: { contains: params.search, mode: 'insensitive' } } },
      ];
    }

    const [transactions, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        orderBy: { [params.sort || 'createdAt']: params.order || 'desc' },
        include: {
          items: { include: { variant: { include: { product: true } } } },
          payments: true,
          customer: { select: { id: true, name: true, phone: true, code: true } },
          user: { select: { id: true, fullName: true } },
          outlet: { select: { id: true, name: true, code: true } },
        },
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return {
      data: transactions,
      meta: { total, page: params.page, limit: params.limit, totalPages: Math.ceil(total / params.limit) },
    };
  }

  async findTransactionById(tenantId: string, id: string) {
    const transaction = await this.prisma.transaction.findFirst({
      where: { id, tenantId },
      include: {
        items: { include: { variant: { include: { product: true } } } },
        payments: true,
        customer: true,
        user: { select: { id: true, fullName: true } },
        outlet: { select: { id: true, name: true, code: true } },
      },
    });

    if (!transaction) throw new Error('Transaksi tidak ditemukan');
    return transaction;
  }

  async findTransactionByReceipt(tenantId: string, receiptNumber: string) {
    const transaction = await this.prisma.transaction.findFirst({
      where: { tenantId, receiptNumber },
      include: {
        items: { include: { variant: { include: { product: true } } } },
        payments: true,
        customer: true,
        user: { select: { id: true, fullName: true } },
        outlet: { select: { id: true, name: true, code: true } },
      },
    });

    if (!transaction) throw new Error('Transaksi tidak ditemukan');
    return transaction;
  }

  // ==================== REFUND ====================

  async refundTransaction(tenantId: string, id: string, dto: any, userId: string) {
    const transaction = await this.prisma.transaction.findFirst({
      where: { id, tenantId },
      include: { items: true, payments: true, customer: true },
    });

    if (!transaction) throw new Error('Transaksi tidak ditemukan');
    if (transaction.status === 'REFUNDED') throw new Error('Transaksi sudah di-refund');
    if (transaction.status === 'CANCELLED') throw new Error('Transaksi sudah dibatalkan');

    const isFullRefund = !dto.items || dto.items.length === 0;
    const refundItems = isFullRefund ? transaction.items : dto.items;

    const refundAmount = refundItems.reduce((sum: number, item: any) => sum + item.total, 0);

    // Process refund in transaction
    const refund = await this.prisma.$transaction(async (tx) => {
      // Update transaction status
      const updatedTransaction = await tx.transaction.update({
        where: { id },
        data: {
          status: isFullRefund ? 'REFUNDED' : 'PARTIAL_REFUND',
          refundedAt: new Date(),
          refundedBy: userId,
        },
      });

      // Restore stock for refunded items
      for (const item of refundItems) {
        const originalItem = transaction.items.find((i) => i.id === item.id);
        if (!originalItem) continue;

        const qty = isFullRefund ? originalItem.quantity : item.quantity;

        await tx.stock.updateMany({
          where: { tenantId: item.tenantId, variantId: originalItem.variantId, outletId: item.outletId },
          data: { quantity: { increment: qty } },
        });

        await tx.stockMovement.create({
          data: {
            tenantId: item.tenantId,
            outletId: originalItem.outletId,
            variantId: originalItem.variantId,
            type: 'RETURN_IN',
            quantity: qty,
            previousQty: 0,
            newQty: 0,
            reference: `REFUND-${transaction.receiptNumber}`,
            userId,
          },
        });
      }

      // Create refund payment record
      await tx.payment.create({
        data: {
          tenantId: transaction.tenantId,
          transactionId: transaction.id,
          method: dto.refundMethod || 'CASH',
          amount: refundAmount,
          reference: `REFUND-${transaction.receiptNumber}`,
          notes: dto.reason || 'Refund transaksi',
          status: 'REFUNDED',
          userId,
        },
      });

      // Update customer debt if applicable
      if (transaction.customerId) {
        await tx.customer.update({
          where: { id: transaction.customerId },
          data: { totalSpent: { decrement: refundAmount } },
        });
      }

      return tx.transaction.findUnique({ where: { id }, include: { items: true, payments: true } });
    });

    return refund;
  }

  // ==================== VOID/CANCEL ====================

  async voidTransaction(tenantId: string, id: string, userId: string, reason: string) {
    const transaction = await this.prisma.transaction.findFirst({
      where: { id, tenantId },
      include: { items: true },
    });

    if (!transaction) throw new Error('Transaksi tidak ditemukan');
    if (transaction.status !== 'COMPLETED' && transaction.status !== 'PENDING') {
      throw new Error('Transaksi tidak bisa dibatalkan');
    }

    // Restore stock
    for (const item of transaction.items) {
      await this.prisma.stock.updateMany({
        where: { tenantId: item.tenantId, variantId: item.variantId, outletId: item.outletId },
        data: { quantity: { increment: item.quantity } },
      });

      await this.prisma.stockMovement.create({
        data: {
          tenantId: item.tenantId,
          outletId: item.outletId,
          variantId: item.variantId,
          type: 'RETURN_IN',
          quantity: item.quantity,
          previousQty: 0,
          newQty: 0,
          reference: `VOID-${transaction.receiptNumber}`,
          userId,
        },
      });
    }

    return this.prisma.transaction.update({
      where: { id },
      data: { status: 'CANCELLED', cancelledAt: new Date(), cancelledBy: userId, notes: reason },
    });
  }

  // ==================== REPORTS ====================

  async getDailySalesReport(tenantId: string, outletId: string, date: Date) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    const where = { tenantId, outletId, createdAt: { gte: start, lte: end }, status: 'COMPLETED' };

    const [transactions, stats] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        include: { payments: true, items: true },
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
        totalSales: stats._sum.total || 0,
        totalSubtotal: stats._sum.subtotal || 0,
        totalDiscount: stats._sum.discountAmount || 0,
        totalTax: stats._sum.taxAmount || 0,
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

  async getSalesReport(tenantId: string, params: any, outletId?: string) {
    const { startDate, endDate } = params;
    const start = new Date(params.startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(params.endDate);
    end.setHours(23, 59, 59, 999);

    const where: any = { tenantId, createdAt: { gte: start, lte: end }, status: 'COMPLETED' };
    if (outletId) where.outletId = outletId;

    const [transactions, stats] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        include: { payments: true, items: true },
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
      period: { start, end },
      summary: {
        totalTransactions: stats._count,
        totalSales: stats._sum.total || 0,
        totalSubtotal: stats._sum.subtotal || 0,
        totalDiscount: stats._sum.discountAmount || 0,
        totalTax: stats._sum.taxAmount || 0,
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

  async getStockReport(tenantId: string, outletId?: string) {
    const where: any = { tenantId };
    if (outletId) where.outletId = outletId;

    const stocks = await this.prisma.stock.findMany({
      where,
      include: {
        variant: { include: { product: true } },
        outlet: { select: { id: true, name: true, code: true } },
      },
    });

    const lowStock = stocks.filter((s) => Number(s.quantity) <= Number(s.minQuantity));
    const outOfStock = stocks.filter((s) => Number(s.quantity) <= 0);

    return {
      summary: {
        totalVariants: stocks.length,
        lowStockCount: lowStock.length,
        outOfStockCount: outOfStock.length,
      },
      lowStock: lowStock.map((s) => ({
        id: s.id,
        productName: s.variant.product.name,
        variantName: s.variant.name,
        sku: s.variant.sku,
        outlet: s.outlet.name,
        quantity: s.quantity,
        minQuantity: s.minQuantity,
      })),
      outOfStock: outOfStock.map((s) => ({
        id: s.id,
        productName: s.variant.product.name,
        variantName: s.variant.name,
        sku: s.variant.sku,
        outlet: s.outlet.name,
      })),
    };
  }

  async getTaxReport(tenantId: string, params: any, outletId?: string) {
    const { startDate, endDate } = params;
    const start = new Date(params.startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(params.endDate);
    end.setHours(23, 59, 59, 999);

    const where: any = { tenantId, createdAt: { gte: start, lte: end }, status: 'COMPLETED', taxEnabled: true };
    if (outletId) where.outletId = outletId;

    const transactions = await this.prisma.transaction.findMany({
      where,
      include: { items: true },
    });

    const taxData = transactions.reduce((acc, t) => {
      const taxableItems = t.items.filter((i) => Number(i.taxAmount) > 0);
      for (const item of taxableItems) {
        const key = `${t.receiptNumber}-${item.id}`;
        acc[key] = {
          receiptNumber: t.receiptNumber,
          date: t.createdAt,
          productName: item.productName,
          variantName: item.variantName,
          quantity: item.quantity,
          price: item.price,
          taxRate: item.taxRate,
          taxAmount: item.taxAmount,
          total: item.total,
        };
      }
      return acc;
    }, {} as Record<string, any>);

    const totalTax = transactions.reduce((sum, t) => sum + Number(t.taxAmount || 0), 0);
    const totalSales = transactions.reduce((sum, t) => sum + Number(t.total || 0), 0);

    return {
      period: { start, end },
      summary: {
        totalTransactions: transactions.length,
        totalSales,
        totalTax,
        taxRate: totalSales > 0 ? (totalTax / totalSales) * 100 : 0,
      },
      details: Object.values(taxData),
    };
  }
}
