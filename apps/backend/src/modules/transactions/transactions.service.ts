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
import { Prisma, PaymentMethod, TransactionStatus, StockMovementType, TransactionType } from '@prisma/client';

// Helper to safely convert Prisma Decimal to number
const toNum = (value: any): number => {
  if (value === null || value === undefined) return 0;
  return Number(value);
};

@Injectable()
export class TransactionsService {
  constructor(private prisma: PrismaService) {}

  // ==================== TRANSACTION CREATION (POS) ====================

  async createTransaction(tenantId: string, outletId: string, userId: string, dto: CreateTransactionDto) {
    const { items, payments, customerId, discountAmount = 0, discountReason, notes } = dto;

    if (!items || items.length === 0) throw new BadRequestException('Item transaksi tidak boleh kosong');
    if (!payments || payments.length === 0) throw new BadRequestException('Pembayaran tidak boleh kosong');

    // Get outlet settings for tax
    const outletSetting = await this.prisma.outletSetting.findUnique({
      where: { outletId },
    });

    const taxEnabled = outletSetting?.taxEnabled || false;
    const taxRate = toNum(outletSetting?.taxRate || 11);
    const taxInclusive = outletSetting?.taxInclusive || false;

    // Validate items and calculate totals
    let subtotal = 0;
    const transactionItems: any[] = [];

    for (const item of items) {
      const variant = await this.prisma.variant.findFirst({
        where: { id: item.variantId, tenantId },
        include: { product: true },
      });
      if (!variant) throw new BadRequestException(`Varian ${item.variantId} tidak ditemukan`);

      const stock = await this.prisma.stock.findFirst({
        where: { tenantId, variantId: item.variantId, outletId },
      });
      if (!stock || toNum(stock.quantity) < item.quantity) {
        throw new BadRequestException(`Stock tidak mencukupi untuk ${variant.product.name} ${variant.name}`);
      }

      // Price validation: use variant's actual price, ignore client-provided price for security
      const actualPrice = toNum(variant.price);
      const price = item.price !== undefined && item.price !== actualPrice
        ? actualPrice // Use actual price, log discrepancy for audit
        : actualPrice;

      const discount = item.discount ?? 0;
      const itemSubtotal = price * item.quantity;

      // Discount validation: cannot exceed item subtotal
      if (discount > itemSubtotal) {
        throw new BadRequestException(
          `Diskon (${discount}) tidak boleh melebihi subtotal item (${itemSubtotal}) untuk ${variant.product.name} ${variant.name}`,
        );
      }

      const itemDiscount = discount;
      const itemTotal = itemSubtotal - itemDiscount;

      subtotal += itemTotal;

      transactionItems.push({
        variantId: item.variantId,
        productId: variant.productId,
        productName: variant.product.name,
        variantName: variant.name || '',
        sku: variant.sku,
        unit: variant.product.baseUnit || 'PCS',
        quantity: item.quantity,
        price,
        discount: itemDiscount,
        total: itemTotal,
      });
    }

    // Calculate tax
    let taxAmount = 0;
    if (taxEnabled) {
      if (taxInclusive) {
        taxAmount = subtotal * (taxRate / (100 + taxRate));
      } else {
        taxAmount = subtotal * (taxRate / 100);
      }
    }

    // Apply discount
    const total = subtotal - discountAmount + taxAmount;

    // Calculate paid amount
    const paidAmount = payments.reduce((sum: number, p: any) => sum + toNum(p.amount), 0);
    const changeAmount = Math.max(0, paidAmount - total);

    // Validate prices and quantities are positive
    for (const item of items) {
      if (item.quantity <= 0) {
        throw new BadRequestException(`Quantity harus lebih dari 0 untuk item ${item.variantId}`);
      }
      if (item.price !== undefined && item.price < 0) {
        throw new BadRequestException(`Harga tidak boleh negatif untuk item ${item.variantId}`);
      }
      if (item.discount !== undefined && item.discount < 0) {
        throw new BadRequestException(`Diskon tidak boleh negatif untuk item ${item.variantId}`);
      }
    }

    // Validate payment amounts are positive
    for (const payment of payments) {
      if (toNum(payment.amount) <= 0) {
        throw new BadRequestException(`Jumlah pembayaran harus lebih dari 0`);
      }
    }

    // Credit payment validation: require customerId when CREDIT payment is used
    const hasCreditPayment = payments.some((p: any) => p.method === 'CREDIT');
    if (hasCreditPayment && !customerId) {
      throw new BadRequestException('Pembayaran CREDIT memerlukan customerId');
    }

    // Validate credit payment has dueDate and positive amount
    for (const payment of payments) {
      if (payment.method === 'CREDIT') {
        if (!payment.dueDate) {
          throw new BadRequestException('Pembayaran CREDIT memerlukan dueDate (jatuh tempo)');
        }
        if (toNum(payment.amount) <= 0) {
          throw new BadRequestException('Jumlah pembayaran CREDIT harus lebih dari 0');
        }
      }
    }

    // VALIDATION: Total credit amount must not exceed total transaction
    const totalCreditAmount = payments
      .filter((p: any) => p.method === 'CREDIT')
      .reduce((sum: number, p: any) => sum + toNum(p.amount), 0);

    if (totalCreditAmount > total) {
      throw new BadRequestException(
        `Total pembayaran CREDIT (${totalCreditAmount}) tidak boleh melebihi total transaksi (${total})`,
      );
    }

    // VALIDATION: Total payment (cash + credit + others) must equal total transaction
    // Allow small rounding differences (1 rupiah)
    if (Math.abs(paidAmount - total) > 1) {
      throw new BadRequestException(
        `Total pembayaran (${paidAmount}) harus sama dengan total transaksi (${total}). Selisih: ${Math.abs(paidAmount - total)}`,
      );
    }

    // Generate receipt number
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const receiptNumber = `TRX-${dateStr}-${randomSuffix}`;

    // Create transaction with items and payments
    return this.prisma.$transaction(async (tx) => {
      // Create transaction first using unchecked create to avoid relation type issues
      const transaction = await tx.transaction.create({
        data: {
          tenantId,
          outletId,
          userId,
          customerId,
          type: 'SALE' as TransactionType,
          status: 'COMPLETED' as TransactionStatus,
          receiptNumber,
          subtotal,
          discountAmount,
          discountReason,
          taxAmount,
          taxRate,
          taxEnabled,
          total,
          paidAmount,
          changeAmount,
          notes,
        } as Prisma.TransactionUncheckedCreateInput,
      });

      // Create items
      await tx.transactionItem.createMany({
        data: transactionItems.map((item: any) => ({
          tenantId,
          transactionId: transaction.id,
          variantId: item.variantId,
          productId: item.productId,
          productName: item.productName,
          variantName: item.variantName,
          sku: item.sku,
          unit: item.unit,
          quantity: item.quantity,
          price: item.price,
          originalPrice: item.price,
          discount: item.discount,
          total: item.total,
        })),
      });

      // Create payments
      await tx.payment.createMany({
        data: payments.map((p: any) => ({
          tenantId,
          userId,
          transactionId: transaction.id,
          method: p.method as PaymentMethod,
          amount: p.amount,
          reference: p.reference,
          notes: p.notes,
        })),
      });

      // Update stock and create stock movements
      for (const item of transactionItems) {
        const stockRecord = await tx.stock.findFirst({ where: { tenantId, variantId: item.variantId, outletId } });
        if (!stockRecord) {
          throw new BadRequestException(`Stock tidak ditemukan untuk varian ${item.variantId}`);
        }

        const previousQty = toNum(stockRecord.quantity);
        const newQty = previousQty - item.quantity;

        if (newQty < 0) {
          throw new BadRequestException(`Stock tidak mencukupi untuk varian ${item.variantId}`);
        }

        await tx.stock.update({
          where: { id: stockRecord.id },
          data: { quantity: newQty },
        });

        // Create stock movement
        await tx.stockMovement.create({
          data: {
            tenantId,
            outletId,
            variantId: item.variantId,
            type: 'SALE' as StockMovementType,
            quantity: item.quantity,
            previousQty,
            newQty,
            reference: `TRX-${transaction.receiptNumber}`,
            notes: `Penjualan ${transaction.receiptNumber}`,
            userId,
          },
        });
      }

      // If customer has credit payment, create debt for each credit payment
      const creditPayments = payments.filter((p: any) => p.method === 'CREDIT');
      if (creditPayments.length > 0 && customerId) {
        for (const creditPayment of creditPayments) {
          const dueDate = creditPayment.dueDate ? new Date(creditPayment.dueDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
          await tx.customerDebt.create({
            data: {
              tenantId,
              customerId,
              transactionId: transaction.id,
              amount: toNum(creditPayment.amount),
              remaining: toNum(creditPayment.amount),
              dueDate,
            },
          });
        }
      }

      // Return transaction with items and payments
      return tx.transaction.findUnique({
        where: { id: transaction.id },
        include: { items: true, payments: true },
      });
    });
  }

  // ==================== TRANSACTION QUERIES ====================

  async findAll(tenantId: string, params: PaginationParams, filters: any = {}) {
    const { page = 1, limit = 20, sort = 'createdAt', order = 'desc' } = params;
    const where: any = { tenantId };

    if (filters.status) where.status = filters.status;
    if (filters.type) where.type = filters.type;
    if (filters.outletId) where.outletId = filters.outletId;
    if (filters.startDate && filters.endDate) {
      where.createdAt = { gte: new Date(filters.startDate), lte: new Date(filters.endDate) };
    }
    if (filters.customerId) where.customerId = filters.customerId;
    if (filters.search) {
      where.OR = [
        { receiptNumber: { contains: filters.search, mode: 'insensitive' } },
        { customer: { name: { contains: filters.search, mode: 'insensitive' } } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        orderBy: buildPrismaOrderBy({ sort, order, page: 1, limit: 20, search: '' }),
        skip: (page - 1) * limit,
        take: limit,
        include: {
          items: true,
          payments: true,
          customer: { select: { id: true, name: true, code: true } },
          outlet: { select: { id: true, name: true, code: true } },
          user: { select: { id: true, fullName: true } },
        },
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return paginate(data, total, { page, limit, sort, order, search: '' });
  }

  async findById(tenantId: string, id: string) {
    const transaction = await this.prisma.transaction.findFirst({
      where: { id, tenantId },
      include: {
        items: { include: { variant: { include: { product: true } } } },
        payments: true,
        customer: true,
        outlet: true,
        user: { select: { id: true, fullName: true } },
      },
    });

    if (!transaction) throw new NotFoundException('Transaksi tidak ditemukan');
    return transaction;
  }

  async findByReceiptNumber(tenantId: string, receiptNumber: string) {
    const transaction = await this.prisma.transaction.findFirst({
      where: { receiptNumber, tenantId },
      include: {
        items: { include: { variant: { include: { product: true } } } },
        payments: true,
        customer: true,
        outlet: true,
        user: { select: { id: true, fullName: true } },
      },
    });

    if (!transaction) throw new NotFoundException('Transaksi tidak ditemukan');
    return transaction;
  }

  // Helper methods for controller
  async findTransactionById(tenantId: string, id: string) {
    return this.findById(tenantId, id);
  }

  async findTransactionByReceipt(tenantId: string, receiptNumber: string) {
    return this.findByReceiptNumber(tenantId, receiptNumber);
  }

  async findTransactions(tenantId: string, params: PaginationParams, outletId?: string) {
    const filters: any = {};
    if (outletId) filters.outletId = outletId;
    return this.findAll(tenantId, params, filters);
  }

  // ==================== REFUND ====================

  async refundTransaction(tenantId: string, id: string, dto: RefundTransactionDto, userId: string) {
    const originalTransaction = await this.findById(tenantId, id);

    if (originalTransaction.status === 'REFUNDED') {
      throw new ConflictException('Transaksi sudah di-refund penuh');
    }
    if (originalTransaction.status === 'PARTIAL_REFUND') {
      // Allow partial refunds but validate
    }

    const refundItems = dto.items || originalTransaction.items.map((item) => ({
      id: item.id,
      quantity: item.quantity,
    }));

    // Aggregate quantities per item ID in case of duplicate entries in the same request
    const aggregatedRefundItems = refundItems.reduce((acc: any, item: any) => {
      const existing = acc.find((i: any) => i.id === item.id);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        acc.push({ ...item });
      }
      return acc;
    }, []);

    return this.prisma.$transaction(async (tx) => {
      // CONCURRENCY CONTROL: Acquire advisory lock to prevent concurrent refunds on same transaction
      // Use single query with hashtextextended + pg_advisory_xact_lock
      await tx.$queryRaw`
        SELECT pg_advisory_xact_lock(hashtextextended(${originalTransaction.id}::text, 0))
      `;

      let refundTotal = 0;

      // Create refund transaction
      for (const item of aggregatedRefundItems) {
        const originalItem = originalTransaction.items.find((i) => i.id === item.id);
        if (!originalItem) throw new BadRequestException(`Item ${item.id} tidak ditemukan`);

        // Check how much of this item has already been refunded (track by original transactionItem ID)
        const existingRefunds = await tx.transactionItem.findMany({
          where: {
            transaction: {
              type: 'RETURN',
              tenantId,
              status: { in: ['COMPLETED', 'PARTIAL_REFUND'] },
              notes: { contains: originalTransaction.receiptNumber },
            },
            originalTransactionItemId: originalItem.id,
          },
        });

        const alreadyRefundedQty = existingRefunds.reduce((sum, ri) => sum + toNum(ri.quantity), 0);
        const availableForRefund = toNum(originalItem.quantity) - alreadyRefundedQty;

        if (toNum(item.quantity) > availableForRefund) {
          throw new BadRequestException(
            `Tidak bisa refund ${item.quantity} unit. Hanya ${availableForRefund} unit yang tersedia untuk di-refund (sudah di-refund: ${alreadyRefundedQty})`,
          );
        }

        const itemPrice = toNum(originalItem.price);
        const itemDiscount = toNum(originalItem.discount || 0);
        const itemTotal = toNum(originalItem.total || 1);
        const itemRefundTotal = itemPrice * toNum(item.quantity) * (1 - itemDiscount / itemTotal);
        refundTotal += itemRefundTotal;

        // Restore stock and create stock movement
        const stockRecord = await tx.stock.findFirst({
          where: { tenantId, variantId: originalItem.variantId, outletId: originalTransaction.outletId },
        });
        if (!stockRecord) {
          throw new BadRequestException(`Stock tidak ditemukan untuk varian ${originalItem.variantId}`);
        }

        // Read stock BEFORE increment for previousQty
        const prevQty = Number(stockRecord.quantity);

        // Increment stock
        await tx.stock.update({
          where: { id: stockRecord.id },
          data: { quantity: { increment: item.quantity } },
        });

        // Read stock AFTER increment for newQty
        const newQty = prevQty + toNum(item.quantity);

        await tx.stockMovement.create({
          data: {
            tenantId,
            outletId: originalTransaction.outletId,
            variantId: originalItem.variantId!,
            type: 'RETURN_IN' as StockMovementType,
            quantity: item.quantity,
            previousQty: prevQty,
            newQty: newQty,
            reference: `REFUND-${originalTransaction.receiptNumber}`,
            notes: `Refund ${originalTransaction.receiptNumber}`,
            userId,
          },
        });
      }

      // Create refund transaction record
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
      const receiptNumber = `RFND-${dateStr}-${randomSuffix}`;

      const refundTransaction = await tx.transaction.create({
        data: {
          tenantId,
          outletId: originalTransaction.outletId,
          userId,
          customerId: originalTransaction.customerId,
          type: 'RETURN' as TransactionType,
          status: 'COMPLETED' as TransactionStatus,
          receiptNumber,
          subtotal: refundTotal,
          discountAmount: 0,
          taxAmount: 0,
          taxRate: 0,
          taxEnabled: false,
          total: refundTotal,
          paidAmount: refundTotal,
          changeAmount: 0,
          notes: `Refund dari ${originalTransaction.receiptNumber}`,
        } as Prisma.TransactionUncheckedCreateInput,
      });

      // Create refund items
      await tx.transactionItem.createMany({
        data: aggregatedRefundItems.map((item: any) => {
          const originalItem = originalTransaction.items.find((i) => i.id === item.id)!;
          return {
            tenantId,
            transactionId: refundTransaction.id,
            variantId: originalItem.variantId!,
            productId: originalItem.productId,
            productName: originalItem.productName,
            variantName: originalItem.variantName,
            sku: originalItem.sku,
            unit: originalItem.unit,
            quantity: item.quantity,
            price: originalItem.price,
            originalPrice: originalItem.price,
            discount: originalItem.discount,
            total: toNum(originalItem.price) * item.quantity,
            originalTransactionItemId: originalItem.id,
          };
        }),
      });

      // Create refund payment
      await tx.payment.create({
        data: {
          tenantId,
          userId,
          transactionId: refundTransaction.id,
          method: dto.refundMethod as PaymentMethod,
          amount: refundTotal,
          reference: dto.reason,
          notes: dto.reason,
        },
      });

      // Update original transaction status based on cumulative refunded quantities
      const allRefundedItems = await tx.transactionItem.findMany({
        where: {
          transaction: {
            type: 'RETURN',
            tenantId,
            status: { in: ['COMPLETED', 'PARTIAL_REFUND'] },
            notes: { contains: originalTransaction.receiptNumber },
          },
          originalTransactionItemId: { in: originalTransaction.items.map((i) => i.id) },
        },
      });

      // Calculate total refunded quantity per original transaction item
      const refundedQtyByOriginalItem = allRefundedItems.reduce((acc, ri) => {
        const key = ri.originalTransactionItemId;
        acc[key] = (acc[key] || 0) + toNum(ri.quantity);
        return acc;
      }, {} as Record<string, number>);

      const isFullRefund = originalTransaction.items.every((oi) => {
        const refundedQty = refundedQtyByOriginalItem[oi.id] || 0;
        return refundedQty >= toNum(oi.quantity);
      });

      await tx.transaction.update({
        where: { id: originalTransaction.id },
        data: { status: isFullRefund ? 'REFUNDED' : 'PARTIAL_REFUND' },
      });

      return refundTransaction;
    });
  }

  async voidTransaction(tenantId: string, id: string, userId: string, reason: string) {
    const transaction = await this.findById(tenantId, id);

    if (transaction.status === 'CANCELLED') {
      throw new ConflictException('Transaksi sudah dibatalkan');
    }

    if (transaction.status === 'COMPLETED' && toNum(transaction.paidAmount) > 0) {
      throw new BadRequestException('Transaksi yang sudah dibayar tidak bisa dibatalkan, gunakan refund');
    }

    return this.prisma.$transaction(async (tx) => {
      // Restore stock for completed transactions
      if (transaction.status === 'COMPLETED') {
        for (const item of transaction.items) {
          const stockRecord = await tx.stock.findFirst({
            where: { tenantId, variantId: item.variantId, outletId: transaction.outletId },
          });
          if (!stockRecord) {
            throw new BadRequestException(`Stock tidak ditemukan untuk varian ${item.variantId}`);
          }

          // Read stock BEFORE increment for previousQty
          const prevQty = Number(stockRecord.quantity);

          // Increment stock
          await tx.stock.update({
            where: { id: stockRecord.id },
            data: { quantity: { increment: item.quantity } },
          });

          // Read stock AFTER increment for newQty
          const newQty = prevQty + toNum(item.quantity);

          await tx.stockMovement.create({
            data: {
              tenantId,
              outletId: transaction.outletId,
              variantId: item.variantId!,
              type: 'RETURN_IN' as StockMovementType,
              quantity: item.quantity,
              previousQty: prevQty,
              newQty: newQty,
              reference: `VOID-${transaction.receiptNumber}`,
              notes: `Void ${transaction.receiptNumber}: ${reason}`,
              userId,
            },
          });
        }
      }

      // Update transaction status - use CANCELLED instead of VOID
      return tx.transaction.update({
        where: { id },
        data: { status: 'CANCELLED' as TransactionStatus, notes: `${transaction.notes || ''}\nVoid: ${reason}`.trim() },
      });
    });
  }

  async printReceipt(tenantId: string, id: string) {
    const transaction = await this.findById(tenantId, id);
    return transaction;
  }

  // ==================== REPORTS ====================

  async getDailySalesReport(tenantId: string, outletId: string, date: Date) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);

    const where = { tenantId, outletId, createdAt: { gte: start, lte: end }, status: 'COMPLETED' as TransactionStatus };

    const [transactions, stats] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        include: { payments: true, items: true, customer: true },
      }),
      this.prisma.transaction.aggregate({
        where,
        _sum: { total: true, subtotal: true, taxAmount: true, discountAmount: true },
        _count: true,
      }),
    ]);

    const paymentBreakdown = transactions.reduce((acc, t) => {
      for (const p of t.payments) {
        acc[p.method] = (acc[p.method] || 0) + toNum(p.amount);
      }
      return acc;
    }, {} as Record<string, number>);

    const topProducts = transactions.flatMap((t) => t.items).reduce((acc, item) => {
      const key = `${item.productName} ${item.variantName || ''}`.trim();
      acc[key] = (acc[key] || 0) + toNum(item.quantity);
      return acc;
    }, {} as Record<string, number>);

    return {
      date: start,
      summary: {
        totalTransactions: stats._count ?? 0,
        totalSales: toNum(stats._sum.total ?? 0),
        totalSubtotal: toNum(stats._sum.subtotal ?? 0),
        totalDiscount: toNum(stats._sum.discountAmount ?? 0),
        totalTax: toNum(stats._sum.taxAmount ?? 0),
      },
      paymentBreakdown,
      topProducts: Object.entries(topProducts)
        .sort(([, a], [, b]) => (b as number) - (a as number))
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
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    const where: any = { tenantId, createdAt: { gte: start, lte: end }, status: 'COMPLETED' as TransactionStatus };
    if (outletId) where.outletId = outletId;

    const [transactions, stats] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        include: { payments: true, items: true, customer: true, outlet: true, user: true },
      }),
      this.prisma.transaction.aggregate({
        where,
        _sum: { total: true, subtotal: true, taxAmount: true, discountAmount: true },
        _count: true,
      }),
    ]);

    const paymentBreakdown = transactions.reduce((acc, t) => {
      for (const p of t.payments) {
        acc[p.method] = (acc[p.method] || 0) + toNum(p.amount);
      }
      return acc;
    }, {} as Record<string, number>);

    const topProducts = transactions.flatMap((t) => t.items).reduce((acc, item) => {
      const key = `${item.productName} ${item.variantName || ''}`.trim();
      acc[key] = (acc[key] || 0) + toNum(item.quantity);
      return acc;
    }, {} as Record<string, number>);

    const dailySales: Record<string, { total: number; count: number }> = {};
    for (const t of transactions) {
      const dateKey = t.createdAt.toISOString().split('T')[0];
      if (!dailySales[dateKey]) dailySales[dateKey] = { total: 0, count: 0 };
      dailySales[dateKey].total += toNum(t.total);
      dailySales[dateKey].count += 1;
    }

    return {
      period: { start, end },
      summary: {
        totalTransactions: stats._count ?? 0,
        totalSales: toNum(stats._sum.total ?? 0),
        totalSubtotal: toNum(stats._sum.subtotal ?? 0),
        totalDiscount: toNum(stats._sum.discountAmount ?? 0),
        totalTax: toNum(stats._sum.taxAmount ?? 0),
        avgTransaction: stats._count && stats._sum.total ? toNum(stats._sum.total) / stats._count : 0,
      },
      dailySales: Object.entries(dailySales).map(([date, data]) => ({ date, ...data })),
      paymentBreakdown,
      topProducts: Object.entries(topProducts)
        .sort(([, a], [, b]) => (b as number) - (a as number))
        .slice(0, 10)
        .map(([name, qty]) => ({ name, quantity: qty })),
    };
  }

  async getStockReport(tenantId: string, outletId?: string) {
    const where: any = { tenantId };
    if (outletId) where.outletId = outletId;

    const [summary, lowStockItems, outOfStockItems, recentMovements] = await Promise.all([
      this.prisma.stock.aggregate({
        where,
        _sum: { quantity: true },
        _count: true,
      }),
      this.prisma.stock.findMany({
        where: { ...where, quantity: { lte: this.prisma.stock.fields.minQuantity } },
        include: { variant: { include: { product: true } }, outlet: true },
        take: 50,
      }),
      this.prisma.stock.findMany({
        where: { ...where, quantity: { lte: 0 } },
        include: { variant: { include: { product: true } }, outlet: true },
        take: 50,
      }),
      this.prisma.stockMovement.findMany({
        where: { tenantId, ...(outletId ? { outletId } : {}) },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: { variant: { include: { product: true } }, outlet: true, user: { select: { fullName: true } } },
      }),
    ]);

    return {
      summary: {
        totalProducts: summary._count ?? 0,
        totalQuantity: toNum(summary._sum.quantity ?? 0),
        lowStockCount: lowStockItems.length,
        outOfStockCount: outOfStockItems.length,
        totalStockValue: 0,
      },
      lowStockItems: lowStockItems.map((s) => ({
        variantId: s.variantId,
        productName: s.variant?.product?.name || '',
        variantName: s.variant?.name || '',
        quantity: toNum(s.quantity),
        minQuantity: toNum(s.minQuantity),
        outlet: { name: s.outlet?.name || '', code: s.outlet?.code || '' },
      })),
      outOfStockItems: outOfStockItems.map((s) => ({
        variantId: s.variantId,
        productName: s.variant?.product?.name || '',
        variantName: s.variant?.name || '',
        outlet: { name: s.outlet?.name || '', code: s.outlet?.code || '' },
      })),
      recentMovements: recentMovements.map((m) => ({
        variantId: m.variantId,
        type: m.type,
        quantity: toNum(m.quantity),
        previousQty: toNum(m.previousQty),
        newQty: toNum(m.newQty),
        reference: m.reference,
        createdAt: m.createdAt,
        outlet: { name: m.outlet?.name || '', code: m.outlet?.code || '' },
        user: { fullName: m.user?.fullName || '' },
      })),
    };
  }
}
