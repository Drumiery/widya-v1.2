import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationParams, paginate, buildPrismaOrderBy } from '../../common/utils/pagination';

import { AdjustStockDto } from './dto/adjust-stock.dto';
import { TransferStockDto } from './dto/transfer-stock.dto';

@Injectable()
export class StockService {
  constructor(private prisma: PrismaService) {}

  // ==================== STOCK QUERIES ====================

  async findStock(tenantId: string, params: any, outletId?: string) {
    const { page = 1, limit = 20, sort = 'updatedAt', order = 'desc', search } = params;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (outletId) where.outletId = outletId;

    // Search by product/variant name or SKU
    if (params.search) {
      where.OR = [
        { variant: { product: { name: { contains: params.search, mode: 'insensitive' } } } },
        { variant: { product: { sku: { contains: params.search, mode: 'insensitive' } } } },
        { variant: { sku: { contains: params.search, mode: 'insensitive' } } },
        { variant: { product: { barcode: { contains: params.search, mode: 'insensitive' } } } },
        { variant: { barcode: { contains: params.search, mode: 'insensitive' } } },
      ];
    }

    const [stocks, total] = await Promise.all([
      this.prisma.stock.findMany({
        where,
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        orderBy: { [params.sort || 'updatedAt']: params.order || 'desc' },
        include: {
          variant: {
            include: {
              product: { select: { id: true, name: true, sku: true, barcode: true, baseUnit: true, images: true } },
            },
          },
          outlet: { select: { id: true, name: true, code: true } },
        },
      }),
      this.prisma.stock.count({ where }),
    ]);

    return {
      data: stocks,
      meta: {
        total,
        page: params.page,
        limit: params.limit,
        totalPages: Math.ceil(total / params.limit),
      },
    };
  }

  async findLowStock(tenantId: string, outletId?: string) {
    const where: any = {
      tenantId,
      quantity: { lte: this.prisma.stock.fields.minQuantity },
    };
    if (outletId) where.outletId = outletId;

    return this.prisma.stock.findMany({
      where,
      include: {
        variant: {
          include: {
            product: { select: { id: true, name: true, sku: true, barcode: true, baseUnit: true } },
          },
        },
        outlet: { select: { id: true, name: true, code: true } },
      },
      orderBy: { quantity: 'asc' },
    });
  }

  async findByVariant(tenantId: string, variantId: string, outletId?: string) {
    const where: any = { tenantId, variantId };
    if (outletId) where.outletId = outletId;

    return this.prisma.stock.findMany({
      where,
      include: { outlet: { select: { id: true, name: true, code: true } } },
    });
  }

  async getStockSummary(tenantId: string, outletId?: string) {
    const where: any = { tenantId };
    if (outletId) where.outletId = outletId;

    const [totalProducts, totalStock, lowStock, outOfStock, totalValue] = await Promise.all([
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
    ]);

    const totalStockValue = totalValue.reduce((sum, s) => {
      const costPrice = Number(s.variant.costPrice || 0);
      return sum + Number(s.quantity) * costPrice;
    }, 0);

    const lowStockItems = await this.findLowStock(where.tenantId, outletId);
    const outOfStockItems = await this.prisma.stock.findMany({
      where: { tenantId, quantity: { lte: 0 }, ...(outletId && { outletId }) },
      include: { variant: { include: { product: true } }, outlet: true },
    });

    return {
      totalProducts: totalValue.length,
      totalQuantity: totalStock._sum.quantity || 0,
      lowStockCount: lowStock,
      outOfStockCount: outOfStock,
      totalStockValue,
      lowStockItems: lowStockItems.slice(0, 10),
      outOfStockItems: outOfStockItems.slice(0, 10),
    };
  }

  // ==================== STOCK ADJUSTMENTS ====================

  async adjustStock(tenantId: string, dto: any, userId: string) {
    const { variantId, outletId, quantity, type, reference, notes } = dto;

    if (quantity <= 0) throw new Error('Quantity harus lebih dari 0');

    const variant = await this.prisma.variant.findFirst({
      where: { id: dto.variantId, tenantId },
      include: { product: true },
    });
    if (!variant) throw new Error('Varian tidak ditemukan');

    const outlet = await this.prisma.outlet.findFirst({
      where: { id: dto.outletId, tenantId },
    });
    if (!outlet) throw new Error('Outlet tidak ditemukan');

    // Get current stock
    const stock = await this.prisma.stock.findFirst({
      where: { tenantId, variantId: dto.variantId, outletId: dto.outletId },
    });

    if (!stock) throw new Error('Stock tidak ditemukan untuk varian/outlet ini');

    const previousQty = Number(stock.quantity);
    let newQty: number;

    switch (dto.type) {
      case 'IN':
        newQty = previousQty + dto.quantity;
        break;
      case 'OUT':
        newQty = previousQty - dto.quantity;
        if (newQty < 0 && !variant.allowNegative) {
          throw new Error('Stock tidak mencukupi');
        }
        break;
      case 'ADJUSTMENT':
        newQty = dto.quantity; // Absolute adjustment
        break;
      default:
        throw new Error('Tipe adjustment tidak valid');
    }

    // Update stock and create movement in transaction
    const [updatedStock, movement] = await this.prisma.$transaction([
      this.prisma.stock.update({
        where: { id: stock.id },
        data: { quantity: newQty, lastCountedAt: new Date() },
      }),
      this.prisma.stockMovement.create({
        data: {
          tenantId,
          outletId: dto.outletId,
          variantId: dto.variantId,
          type: dto.type,
          quantity: dto.quantity,
          previousQty,
          newQty,
          reference: dto.reference,
          notes: dto.notes,
          userId: dto.userId,
        },
      }),
    ]);

    // Check low stock alert
    if (newQty <= Number(stock.minQuantity)) {
      // Could trigger notification here
    }

    return { stock: updatedStock, movement };
  }

  async bulkAdjustStock(tenantId: string, adjustments: any[], userId: string) {
    const results = [];
    for (const adj of adjustments) {
      try {
        const result = await this.adjustStock(tenantId, { ...adj, userId });
        results.push({ success: true, variantId: adj.variantId, data: result });
      } catch (error) {
        results.push({ success: false, variantId: adj.variantId, error: error.message });
      }
    }
    return results;
  }

  // ==================== STOCK MOVEMENTS ====================

  async getMovements(tenantId: string, params: any, outletId?: string) {
    const { page = 1, limit = 20, sort = 'createdAt', order = 'desc', search, type } = params;
    const skip = (page - 1) * params.limit;

    const where: any = { tenantId };
    if (outletId) where.outletId = outletId;
    if (params.type) where.type = params.type;

    if (params.search) {
      where.OR = [
        { variant: { product: { name: { contains: params.search, mode: 'insensitive' } } } },
        { reference: { contains: params.search, mode: 'insensitive' } },
      ];
    }

    const [movements, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        orderBy: { [params.sort || 'createdAt']: params.order || 'desc' },
        include: {
          variant: { include: { product: { select: { name: true, sku: true } } } },
          outlet: { select: { name: true, code: true } },
          user: { select: { fullName: true } },
        },
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return { data: movements, meta: { total, page: params.page, limit: params.limit, totalPages: Math.ceil(total / params.limit) } };
  }

  // ==================== STOCK TAKE / COUNT ====================

  async stockTake(tenantId: string, dto: any, userId: string) {
    const { outletId, items } = dto; // items: [{ variantId, countedQty, notes }]

    const results = [];
    for (const item of items) {
      const stock = await this.prisma.stock.findFirst({
        where: { tenantId, variantId: item.variantId, outletId: item.outletId },
      });

      if (!stock) continue;

      const previousQty = Number(stock.quantity);
      const newQty = item.countedQty;
      const diff = newQty - previousQty;

      const [updatedStock, movement] = await this.prisma.$transaction([
        this.prisma.stock.update({
          where: { id: stock.id },
          data: { quantity: newQty, lastCountedAt: new Date() },
        }),
        this.prisma.stockMovement.create({
          data: {
            tenantId,
            outletId: item.outletId,
            variantId: item.variantId,
            type: 'ADJUSTMENT',
            quantity: Math.abs(diff),
            previousQty,
            newQty,
            reference: 'STOCK_TAKE',
            notes: item.notes || 'Stock take manual',
            userId,
          },
        }),
      ]);

      results.push({ variantId: item.variantId, previousQty, newQty, diff });
    }

    return { success: true, data: results };
  }

  // ==================== STOCK TRANSFER ====================

  async transferStock(tenantId: string, dto: any, userId: string) {
    const { fromOutletId, toOutletId, items, reference, notes } = dto;

    if (fromOutletId === toOutletId) throw new Error('Outlet asal dan tujuan tidak boleh sama');

    const fromOutlet = await this.prisma.outlet.findFirst({ where: { id: dto.fromOutletId, tenantId } });
    const toOutlet = await this.prisma.outlet.findFirst({ where: { id: dto.toOutletId, tenantId } });

    if (!fromOutlet || !toOutlet) throw new Error('Outlet tidak valid');

    const results = [];

    for (const item of dto.items) {
      const { variantId, quantity } = item;

      const fromStock = await this.prisma.stock.findFirst({
        where: { tenantId, variantId, outletId: fromOutletId },
      });
      if (!fromStock) throw new Error(`Stock tidak ditemukan untuk varian ${variantId} di outlet asal`);

      if (Number(fromStock.quantity) < quantity) {
        throw new Error(`Stock tidak mencukupi untuk varian ${variantId}`);
      }

      // Get or create destination stock
      let toStock = await this.prisma.stock.findFirst({
        where: { tenantId, variantId, outletId: toOutletId },
      });

      if (!toStock) {
        toStock = await this.prisma.stock.create({
          data: { tenantId, outletId: toOutletId, variantId, quantity: 0, minQuantity: 5 },
        });
      }

      const fromPreviousQty = Number(fromStock.quantity);
      const toPreviousQty = Number(toStock.quantity);
      const fromNewQty = fromPreviousQty - quantity;
      const toNewQty = toPreviousQty + quantity;

      const [, , fromMovement, toMovement] = await this.prisma.$transaction([
        this.prisma.stock.update({
          where: { id: fromStock.id },
          data: { quantity: fromNewQty },
        }),
        this.prisma.stock.update({
          where: { id: toStock.id },
          data: { quantity: toNewQty },
        }),
        this.prisma.stockMovement.create({
          data: {
            tenantId,
            outletId: fromOutletId,
            variantId,
            type: 'TRANSFER_OUT',
            quantity,
            previousQty: fromPreviousQty,
            newQty: fromNewQty,
            reference: dto.reference || 'TRANSFER',
            notes: dto.notes,
            userId,
          },
        }),
        this.prisma.stockMovement.create({
          data: {
            tenantId,
            outletId: toOutletId,
            variantId,
            type: 'TRANSFER_IN',
            quantity,
            previousQty: toPreviousQty,
            newQty: toNewQty,
            reference: dto.reference || 'TRANSFER',
            notes: dto.notes,
            userId,
          },
        }),
      ]);

      results.push({ variantId, fromOutlet: fromOutlet.code, toOutlet: toOutlet.code, quantity });
    }

    return { success: true, data: results };
  }
}