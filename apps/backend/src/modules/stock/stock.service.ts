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
import { StockMovementQueryDto } from './dto/stock-movement-query.dto';
import { StockMovementType } from '@prisma/client';

@Injectable()
export class StockService {
  constructor(private prisma: PrismaService) {}

  // ==================== STOCK QUERIES ====================

  async findAll(tenantId: string, params: any, outletId?: string) {
    const { page = 1, limit = 20, search, lowStock } = params;
    const where: any = { tenantId };
    if (outletId) where.outletId = outletId;
    if (search) {
      where.OR = [
        { variant: { product: { name: { contains: search, mode: 'insensitive' } } } },
        { variant: { sku: { contains: search, mode: 'insensitive' } } },
        { variant: { barcode: { contains: search, mode: 'insensitive' } } },
      ];
    }
    if (lowStock) {
      where.quantity = { lte: this.prisma.stock.fields.minQuantity };
    }

    const [data, total] = await Promise.all([
      this.prisma.stock.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          variant: { include: { product: true } },
          outlet: true,
        },
      }),
      this.prisma.stock.count({ where }),
    ]);

    return paginate(data, total, { page, limit, sort: 'updatedAt', order: 'desc', search: '' });
  }

  async getLowStock(tenantId: string, outletId?: string) {
    const where: any = { tenantId, quantity: { lte: this.prisma.stock.fields.minQuantity } };
    if (outletId) where.outletId = outletId;

    return this.prisma.stock.findMany({
      where,
      include: { variant: { include: { product: true } }, outlet: true },
    });
  }

  async getStockSummary(tenantId: string, outletId?: string) {
    const where: any = { tenantId };
    if (outletId) where.outletId = outletId;

    const [totalProducts, totalStock, lowStock, outOfStock] = await Promise.all([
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
    ]);

    return {
      totalProducts,
      totalQuantity: totalStock._sum.quantity || 0,
      lowStockCount: lowStock,
      outOfStockCount: outOfStock,
    };
  }

  // ==================== STOCK ADJUSTMENTS ====================

  async adjustStock(tenantId: string, outletId: string, dto: AdjustStockDto) {
    const { variantId, quantity, type, reference, notes } = dto;

    const stock = await this.prisma.stock.findFirst({
      where: { tenantId, variantId, outletId },
    });

    if (!stock) {
      throw new NotFoundException('Stock tidak ditemukan');
    }

    let newQuantity: number;
    let movementType: StockMovementType;

    switch (type) {
      case StockMovementType.PURCHASE:
      case StockMovementType.RETURN_IN:
      case StockMovementType.TRANSFER_IN:
      case StockMovementType.OPENING:
        newQuantity = Number(stock.quantity) + quantity;
        movementType = type;
        break;
      case StockMovementType.SALE:
      case StockMovementType.RETURN_OUT:
      case StockMovementType.TRANSFER_OUT:
      case StockMovementType.WASTE:
        newQuantity = Number(stock.quantity) - quantity;
        if (newQuantity < 0) throw new BadRequestException('Stock tidak mencukupi');
        movementType = type;
        break;
      case StockMovementType.ADJUSTMENT:
        newQuantity = quantity;
        movementType = StockMovementType.ADJUSTMENT;
        break;
      default:
        throw new BadRequestException('Tipe pergerakan stock tidak valid');
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedStock = await tx.stock.update({
        where: { id: stock.id },
        data: { quantity: newQuantity },
      });

      await tx.stockMovement.create({
        data: {
          tenantId,
          outletId,
          variantId,
          type: movementType,
          quantity,
          previousQty: Number(stock.quantity),
          newQty: newQuantity,
          reference,
          notes,
          userId: 'system', // Will be overridden by controller
        },
      });

      return updatedStock;
    });
  }

  async bulkAdjustStock(tenantId: string, dto: any) {
    const { items } = dto;

    return this.prisma.$transaction(async (tx) => {
      const results = [];
      for (const item of items) {
        const stock = await tx.stock.findFirst({
          where: { tenantId, variantId: item.variantId, outletId: item.outletId },
        });

        if (!stock) {
          throw new NotFoundException(`Stock tidak ditemukan untuk varian ${item.variantId}`);
        }

        let newQuantity: number;
        let movementType: StockMovementType;

        switch (item.type) {
          case StockMovementType.PURCHASE:
          case StockMovementType.RETURN_IN:
          case StockMovementType.TRANSFER_IN:
          case StockMovementType.OPENING:
            newQuantity = Number(stock.quantity) + item.quantity;
            movementType = item.type;
            break;
          case StockMovementType.SALE:
          case StockMovementType.RETURN_OUT:
          case StockMovementType.TRANSFER_OUT:
          case StockMovementType.WASTE:
            newQuantity = Number(stock.quantity) - item.quantity;
            if (newQuantity < 0) throw new BadRequestException(`Stock tidak mencukupi untuk varian ${item.variantId}`);
            movementType = item.type;
            break;
          case StockMovementType.ADJUSTMENT:
            newQuantity = item.quantity;
            movementType = StockMovementType.ADJUSTMENT;
            break;
          default:
            throw new BadRequestException('Tipe pergerakan stock tidak valid');
        }

        await tx.stock.update({
          where: { id: stock.id },
          data: { quantity: newQuantity },
        });

        await tx.stockMovement.create({
          data: {
            tenantId,
            outletId: item.outletId,
            variantId: item.variantId,
            type: movementType,
            quantity: item.quantity,
            previousQty: Number(stock.quantity),
            newQty: newQuantity,
            reference: item.reference,
            notes: item.notes,
            userId: 'system',
          },
        });

        results.push({ variantId: item.variantId, newQuantity });
      }
      return results;
    });
  }

  async getMovements(tenantId: string, params: any, outletId?: string) {
    const { page = 1, limit = 20, type, search } = params;
    const where: any = { tenantId };
    if (outletId) where.outletId = outletId;
    if (type) where.type = type;
    if (search) {
      where.OR = [
        { variant: { product: { name: { contains: search, mode: 'insensitive' } } } },
        { variant: { sku: { contains: search, mode: 'insensitive' } } },
        { reference: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: { variant: { include: { product: true } }, outlet: true, user: true },
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return paginate(data, total, { page, limit, sort: 'createdAt', order: 'desc', search: '' });
  }

  async transferStock(tenantId: string, dto: any, userId: string) {
    const { items } = dto;

    return this.prisma.$transaction(async (tx) => {
      const results = [];
      for (const item of items) {
        const { variantId, sourceOutletId, destinationOutletId, quantity, reason } = item;

        const sourceStock = await tx.stock.findFirst({
          where: { tenantId, variantId, outletId: sourceOutletId },
        });

        if (!sourceStock) {
          throw new NotFoundException(`Stock tidak ditemukan di outlet asal`);
        }

        if (Number(sourceStock.quantity) < quantity) {
          throw new BadRequestException('Stock tidak mencukupi di outlet asal');
        }

        let destStock = await tx.stock.findFirst({
          where: { tenantId, variantId, outletId: destinationOutletId },
        });

        if (!destStock) {
          destStock = await tx.stock.create({
            data: {
              tenantId,
              variantId,
              outletId: destinationOutletId,
              quantity: 0,
              minQuantity: 5,
            },
          });
        }

        const sourceNewQty = Number(sourceStock.quantity) - quantity;
        const destNewQty = Number(destStock.quantity) + quantity;

        await tx.stock.update({
          where: { id: sourceStock.id },
          data: { quantity: sourceNewQty },
        });

        await tx.stock.update({
          where: { id: destStock.id },
          data: { quantity: destNewQty },
        });

        await tx.stockMovement.create({
          data: {
            tenantId,
            outletId: sourceOutletId,
            variantId,
            type: StockMovementType.TRANSFER_OUT,
            quantity,
            previousQty: Number(sourceStock.quantity),
            newQty: sourceNewQty,
            reference: `TRANSFER-${destinationOutletId}`,
            notes: reason || `Transfer ke outlet ${destinationOutletId}`,
            userId,
          },
        });

        await tx.stockMovement.create({
          data: {
            tenantId,
            outletId: destinationOutletId,
            variantId,
            type: StockMovementType.TRANSFER_IN,
            quantity,
            previousQty: Number(destStock.quantity),
            newQty: destNewQty,
            reference: `TRANSFER-${sourceOutletId}`,
            notes: reason || `Transfer dari outlet ${sourceOutletId}`,
            userId,
          },
        });

        results.push({ variantId, sourceOutletId, destinationOutletId, quantity });
      }
      return results;
    });
  }
}
