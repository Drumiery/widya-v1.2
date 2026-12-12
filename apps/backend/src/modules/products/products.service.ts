import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationParams, paginate, buildPrismaOrderBy, buildPrismaWhere } from '../../common/utils/pagination';

import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { CreateVariantDto } from './dto/create-variant.dto';
import { UpdateVariantDto } from './dto/update-variant.dto';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  // ==================== CATEGORIES ====================

  async createCategory(tenantId: string, dto: any) {
    const existing = await this.prisma.category.findFirst({
      where: { tenantId, code: dto.code },
    });

    if (existing) {
      throw new ConflictException('Kode kategori sudah digunakan');
    }

    return this.prisma.category.create({
      data: { ...dto, tenantId },
    });
  }

  async findCategories(tenantId: string, params: any) {
    const { page, limit, sort, order, search } = params;
    const skip = (page - 1) * limit;

    const where = {
      tenantId,
      ...buildPrismaWhere(search, ['name', 'code']),
    };

    const [categories, total] = await Promise.all([
      this.prisma.category.findMany({
        where,
        skip,
        take: limit,
        orderBy: buildPrismaOrderBy({ sort, order }),
        include: { _count: { select: { products: true } } },
      }),
      this.prisma.category.count({ where }),
    ]);

    return paginate(categories, total, { page, limit, sort: params.sort, order: params.order });
  }

  async findCategoryById(tenantId: string, id: string) {
    const category = await this.prisma.category.findFirst({
      where: { id, tenantId },
      include: { children: true, parent: true, _count: { select: { products: true } } },
    });

    if (!category) throw new Error('Kategori tidak ditemukan');
    return category;
  }

  async updateCategory(tenantId: string, id: string, dto: any) {
    return this.prisma.category.update({
      where: { id, tenantId },
      data: dto,
    });
  }

  async deleteCategory(tenantId: string, id: string) {
    const category = await this.prisma.category.findFirst({ where: { id, tenantId } });
    if (!category) throw new Error('Kategori tidak ditemukan');

    const hasChildren = await this.prisma.category.count({ where: { parentId: id, tenantId } });
    if (hasChildren > 0) {
      throw new Error('Kategori memiliki sub-kategori, hapus sub-kategori terlebih dahulu');
    }

    const hasProducts = await this.prisma.product.count({ where: { categoryId: id, tenantId } });
    if (hasProducts > 0) {
      throw new Error('Kategori memiliki produk, pindahkan produk terlebih dahulu');
    }

    await this.prisma.category.delete({ where: { id, tenantId } });
    return { success: true };
  }

  // ==================== PRODUCTS ====================

  async createProduct(tenantId: string, dto: CreateProductDto) {
    // Check SKU unique
    const existingSku = await this.prisma.product.findFirst({
      where: { tenantId, sku: dto.sku },
    });
    if (existingSku) throw new ConflictException('SKU sudah digunakan');

    if (dto.barcode) {
      const existingBarcode = await this.prisma.product.findFirst({
        where: { tenantId, barcode: dto.barcode },
      });
      if (existingBarcode) throw new ConflictException('Barcode sudah digunakan');
    }

    // Check category exists
    if (dto.categoryId) {
      const category = await this.prisma.category.findFirst({
        where: { id: dto.categoryId, tenantId },
      });
      if (!category) throw new Error('Kategori tidak ditemukan');
    }

    const product = await this.prisma.product.create({
      data: { ...dto, tenantId },
      include: { category: true, variants: true },
    });

    return product;
  }

  async findProducts(tenantId: string, params: any, outletId?: string) {
    const { page, limit, sort, order, search } = params;
    const skip = (page - 1) * limit;

    const where: any = {
      tenantId,
      ...(outletId && { outletId }),
      ...buildPrismaWhere(search, ['name', 'sku', 'barcode', 'description']),
    };

    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: buildPrismaOrderBy({ sort, order }),
        include: { category: true, variants: true, stocks: outletId ? { where: { outletId } } : true },
      }),
      this.prisma.product.count({ where }),
    ]);

    // Add stock info for each product
    const productsWithStock = await Promise.all(
      products.map(async (product) => {
        const stock = outletId
          ? product.stocks[0]
          : await this.prisma.stock.findMany({
              where: { variantId: { in: product.variants.map((v) => v.id) } },
              include: { outlet: true },
            });

        return { ...product, stock };
      })
    );

    return paginate(productsWithStock, total, { page, limit, sort: params.sort, order: params.order });
  }

  async findProductById(tenantId: string, id: string, outletId?: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId },
      include: {
        category: true,
        variants: { include: { stocks: outletId ? { where: { outletId } } : true } },
        stocks: outletId ? { where: { outletId } } : true,
      },
    });

    if (!product) throw new Error('Produk tidak ditemukan');

    return product;
  }

  async updateProduct(tenantId: string, id: string, dto: UpdateProductDto) {
    const product = await this.prisma.product.findFirst({ where: { id, tenantId } });
    if (!product) throw new Error('Produk tidak ditemukan');

    if (dto.sku && dto.sku !== product.sku) {
      const existing = await this.prisma.product.findFirst({
        where: { tenantId, sku: dto.sku, NOT: { id } },
      });
      if (existing) throw new ConflictException('SKU sudah digunakan');
    }

    if (dto.barcode && dto.barcode !== product.barcode) {
      const existing = await this.prisma.product.findFirst({
        where: { tenantId, barcode: dto.barcode, NOT: { id } },
      });
      if (existing) throw new ConflictException('Barcode sudah digunakan');
    }

    if (dto.categoryId) {
      const category = await this.prisma.category.findFirst({
        where: { id: dto.categoryId, tenantId },
      });
      if (!category) throw new Error('Kategori tidak ditemukan');
    }

    return this.prisma.product.update({
      where: { id, tenantId },
      data: dto,
      include: { category: true, variants: true },
    });
  }

  async deleteProduct(tenantId: string, id: string) {
    const product = await this.prisma.product.findFirst({ where: { id, tenantId } });
    if (!product) throw new Error('Produk tidak ditemukan');

    // Check if product has transactions
    const hasTransactions = await this.prisma.transactionItem.count({
      where: { productId: id, tenantId: tenantId },
    });

    if (hasTransactions > 0) {
      // Soft delete - mark inactive
      return this.prisma.product.update({
        where: { id, tenantId },
        data: { isActive: false },
      });
    }

    await this.prisma.product.delete({ where: { id, tenantId } });
    return { success: true };
  }

  // ==================== VARIANTS ====================

  async createVariant(tenantId: string, productId: string, dto: CreateVariantDto) {
    const product = await this.prisma.product.findFirst({ where: { id: productId, tenantId } });
    if (!product) throw new Error('Produk tidak ditemukan');

    const existingSku = await this.prisma.variant.findFirst({
      where: { tenantId, sku: dto.sku },
    });
    if (existingSku) throw new ConflictException('SKU varian sudah digunakan');

    if (dto.barcode) {
      const existingBarcode = await this.prisma.variant.findFirst({
        where: { tenantId, barcode: dto.barcode },
      });
      if (existingBarcode) throw new ConflictException('Barcode varian sudah digunakan');
    }

    const variant = await this.prisma.variant.create({
      data: { ...dto, tenantId, productId },
    });

    // Create stock records for all outlets
    const outlets = await this.prisma.outlet.findMany({ where: { tenantId: tenantId, isActive: true } });
    await this.prisma.stock.createMany({
      data: outlets.map((outlet) => ({
        tenantId,
        outletId: outlet.id,
        variantId: variant.id,
        quantity: 0,
        minQuantity: 5,
      })),
    });

    return variant;
  }

  async findVariants(tenantId: string, productId: string) {
    return this.prisma.variant.findMany({
      where: { tenantId, productId },
      orderBy: { sortOrder: 'asc' },
      include: { stocks: true },
    });
  }

  async updateVariant(tenantId: string, variantId: string, dto: UpdateVariantDto) {
    const variant = await this.prisma.variant.findFirst({ where: { id: variantId, tenantId } });
    if (!variant) throw new Error('Varian tidak ditemukan');

    if (dto.sku && dto.sku !== variant.sku) {
      const existing = await this.prisma.variant.findFirst({
        where: { tenantId, sku: dto.sku, NOT: { id: variantId } },
      });
      if (existing) throw new ConflictException('SKU sudah digunakan');
    }

    return this.prisma.variant.update({
      where: { id: variantId, tenantId },
      data: dto,
    });
  }

  async deleteVariant(tenantId: string, variantId: string) {
    const variant = await this.prisma.variant.findFirst({ where: { id: variantId, tenantId } });
    if (!variant) throw new Error('Varian tidak ditemukan');

    // Check transactions
    const hasTransactions = await this.prisma.transactionItem.count({
      where: { variantId, tenantId },
    });

    if (hasTransactions > 0) {
      return this.prisma.variant.update({
        where: { id: variantId, tenantId },
        data: { isActive: false },
      });
    }

    await this.prisma.variant.delete({ where: { id: variantId, tenantId } });
    return { success: true };
  }
}