import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AdjustStockDto,
  TransferStockDto,
  StockMovementQueryDto,
} from './dto';
import { StockMovementType, Prisma } from '@prisma/client';

@Injectable()
export class StockService {
  constructor(private prisma: PrismaService) {}

  async findAll(tenantId: string, params: any, outletId?: string) {
    const page = parseInt(params.page) || 1;
    const limit = parseInt(params.limit) || 20;
    const skip = (page - 1) * limit;
    const { sortBy = 'variantId', sortOrder = 'asc', ...filters } = params;

    const where: any = { tenantId };

    if (filters.outletId) where.outletId = filters.outletId;
    if (filters.variantId) where.variantId = filters.variantId;
    if (filters.lowStock) where.quantity = { lte: 10 };

    const [data, total] = await Promise.all([
      this.prisma.stock.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          variant: { include: { product: true } },
          outlet: true,
        },
      }),
      this.prisma.stock.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        sort: sortBy,
        order: sortOrder,
      },
    };
  }

  async findById(tenantId: string, variantId: string, outletId: string) {
    const stock = await this.prisma.stock.findFirst({
      where: { tenantId, variantId, outletId },
      include: { variant: { include: { product: true } }, outlet: true },
    });

    if (!stock) throw new NotFoundException('Stock tidak ditemukan');
    return stock;
  }

  async getLowStock(tenantId: string, outletId?: string) {
    const where: any = {
      tenantId,
      quantity: { lte: Prisma.raw('minStock') },
    };
    if (outletId) where.outletId = outletId;

    return this.prisma.stock.findMany({
      where,
      include: { variant: { include: { product: true } }, outlet: true },
    });
  }

  async getStockSummary(tenantId: string, outletId?: string) {
    const where: any = { tenantId };
    if (outletId) where.outletId = outletId;

    const [totalProducts, lowStockCount, outOfStockCount, totalValue] = await Promise.all([
      this.prisma.stock.count({ where }),
      this.prisma.stock.count({
        where: { ...where, quantity: { lte: Prisma.raw('minStock'), gt: 0 } },
      }),
      this.prisma.stock.count({ where: { ...where, quantity: 0 } }),
      this.prisma.stock.aggregate({
        where,
        _sum: { quantity: true },
      }),
    ]);

    return {
      totalProducts,
      lowStockCount,
      outOfStockCount,
      totalQuantity: totalValue._sum.quantity || 0,
    };
  }

  async adjustStock(tenantId: string, outletId: string, dto: AdjustStockDto) {
    const { variantId, type, quantity, reason, referenceId, referenceType } = dto;

    const stock = await this.prisma.stock.findFirst({
      where: { tenantId, outletId, variantId },
    });

    if (!stock) throw new NotFoundException('Stock tidak ditemukan untuk variant ini');

    let newQuantity: number;
    let movementType: StockMovementType;

    switch (type) {
      case 'IN':
        newQuantity = stock.quantity + quantity;
        movementType = StockMovementType.PURCHASE;
        break;
      case 'OUT':
        newQuantity = stock.quantity - quantity;
        if (newQuantity < 0) throw new BadRequestException('Stock tidak mencukupi');
        movementType = StockMovementType.SALE;
        break;
      case 'ADJUSTMENT':
        newQuantity = quantity;
        movementType = StockMovementType.ADJUSTMENT;
        break;
      default:
        throw new BadRequestException('Tipe adjustment tidak valid');
    }

    const [updatedStock, movement] = await this.prisma.$transaction([
      this.prisma.stock.update({
        where: { id: stock.id },
        data: { quantity: newQuantity, lastCountedAt: new Date() },
        include: { variant: { include: { product: true } }, outlet: true },
      }),
      this.prisma.stockMovement.create({
        data: {
          tenantId,
          outletId,
          variantId,
          type: movementType,
          previousQty: stock.quantity,
          newQty: newQuantity,
          quantity: Math.abs(newQuantity - stock.quantity),
          reason,
          referenceId,
          referenceType,
          userId: 'system', // Will be overridden by controller
        },
      }),
    ]);

    return { stock: updatedStock, movement };
  }

  async bulkAdjustStock(tenantId: string, dto: any) {
    const { adjustments, userId } = dto;
    const results = [];

    for (const adj of adjustments) {
      const { variantId, outletId, type, quantity, reason } = adj;
      try {
        const result = await this.adjustStock(tenantId, outletId, {
          variantId,
          type,
          quantity,
          reason,
        });
        results.push({ success: true, variantId, ...result });
      } catch (error) {
        results.push({ success: false, variantId, error: error.message });
      }
    }

    return results;
  }

  async getMovements(tenantId: string, params: StockMovementQueryDto, outletId?: string) {
    const page = parseInt(params.page) || 1;
    const limit = parseInt(params.limit) || 20;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (outletId) where.outletId = outletId;
    if (params.type) where.type = params.type;
    if (params.search) {
      where.OR = [
        { variant: { product: { name: { contains: params.search, mode: 'insensitive' } } } },
        { variant: { sku: { contains: params.search, mode: 'insensitive' } } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { variant: { include: { product: true } }, outlet: true, user: { select: { id: true, name: true } } },
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async transferStock(tenantId: string, dto: TransferStockDto, userId: string) {
    const { sourceOutletId, destinationOutletId, variantId, quantity, reason } = dto;

    if (sourceOutletId === destinationOutletId) {
      throw new BadRequestException('Outlet asal dan tujuan tidak boleh sama');
    }

    // Check source stock
    const sourceStock = await this.prisma.stock.findFirst({
      where: { tenantId, outletId: sourceOutletId, variantId },
    });

    if (!sourceStock) throw new NotFoundException('Stock tidak ditemukan di outlet asal');
    if (sourceStock.quantity < quantity) {
      throw new BadRequestException('Stock tidak mencukupi di outlet asal');
    }

    // Check or create destination stock
    let destStock = await this.prisma.stock.findFirst({
      where: { tenantId, outletId: destinationOutletId, variantId },
    });

    if (!destStock) {
      const variant = await this.prisma.variant.findFirst({ where: { id: variantId, tenantId } });
      if (!variant) throw new NotFoundException('Variant tidak ditemukan');

      destStock = await this.prisma.stock.create({
        data: {
          tenantId,
          outletId: destinationOutletId,
          productId: variant.productId,
          variantId,
          quantity: 0,
          minStock: variant.minStock || 10,
          maxStock: variant.maxStock || 1000,
        },
      });
    }

    const [updatedSource, updatedDest, outMovement, inMovement] = await this.prisma.$transaction([
      this.prisma.stock.update({
        where: { id: sourceStock.id },
        data: { quantity: sourceStock.quantity - quantity },
      }),
      this.prisma.stock.update({
        where: { id: destStock.id },
        data: { quantity: destStock.quantity + quantity },
      }),
      this.prisma.stockMovement.create({
        data: {
          tenantId,
          outletId: sourceOutletId,
          variantId,
          type: StockMovementType.TRANSFER_OUT,
          previousQty: sourceStock.quantity,
          newQty: sourceStock.quantity - quantity,
          quantity,
          reason: `Transfer ke outlet ${destinationOutletId}: ${reason}`,
          userId,
        },
      }),
      this.prisma.stockMovement.create({
        data: {
          tenantId,
          outletId: destinationOutletId,
          variantId,
          type: StockMovementType.TRANSFER_IN,
          previousQty: destStock.quantity,
          newQty: destStock.quantity + quantity,
          quantity,
          reason: `Transfer dari outlet ${sourceOutletId}: ${reason}`,
          userId,
        },
      }),
    ]);

    return { sourceStock: updatedSource, destStock: updatedDest, outMovement, inMovement };
  }
}
