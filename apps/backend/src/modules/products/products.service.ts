import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationParams, paginate, buildPrismaWhere, buildPrismaOrderBy } from '../../common/utils/pagination';

import {
  CreateProductDto,
  UpdateProductDto,
  CreateCategoryDto,
  UpdateCategoryDto,
  CreateVariantDto,
  UpdateVariantDto,
} from './dto';
import { ProductType } from '@prisma/client';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  // ==================== PRODUCTS ====================

  async createProduct(tenantId: string, dto: CreateProductDto) {
    const { variants, ...productData } = dto;

    // Check if SKU already exists in tenant
    const existing = await this.prisma.product.findFirst({
      where: { tenantId, sku: productData.sku },
    });
    if (existing) throw new ConflictException('SKU sudah digunakan');

    // Create product with variants
    return this.prisma.product.create({
      data: {
        ...productData,
        tenantId,
        variants: variants?.length
          ? {
              create: variants.map((v) => ({
                ...v,
                tenantId,
                attributes: v.attributes as any,
                dimensions: v.dimensions as any,
              })),
            }
          : undefined,
      },
      include: { variants: true, category: true },
    });
  }

  async findAllProducts(tenantId: string, params: PaginationParams, outletId?: string) {
    const where = {
      tenantId,
      ...(outletId && { outletId }),
      ...buildPrismaWhere(params.search, ['name', 'sku', 'barcode']),
    };

    return paginate(
      await this.prisma.product.findMany({
        where,
        orderBy: buildPrismaOrderBy(params),
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        include: { variants: true, category: true, stocks: true },
      }),
      await this.prisma.product.count({ where }),
      params,
    );
  }

  async findProductById(tenantId: string, id: string) {
    const product = await this.prisma.product.findFirst({
      where: { tenantId, id },
      include: { variants: { include: { stocks: true } }, category: true },
    });
    if (!product) throw new NotFoundException('Produk tidak ditemukan');
    return product;
  }

  async updateProduct(tenantId: string, id: string, dto: UpdateProductDto) {
    const existing = await this.prisma.product.findFirst({ where: { tenantId, id } });
    if (!existing) throw new NotFoundException('Produk tidak ditemukan');

    return this.prisma.$transaction(async (tx) => {
      // Update product
      const product = await tx.product.update({
        where: { id },
        data: dto,
      });

      return tx.product.findUnique({
        where: { id },
        include: { variants: { include: { stocks: true } }, category: true },
      });
    });
  }

  async deleteProduct(tenantId: string, id: string) {
    const existing = await this.prisma.product.findFirst({ where: { tenantId, id } });
    if (!existing) throw new NotFoundException('Produk tidak ditemukan');

    await this.prisma.product.delete({ where: { id } });
    return { success: true };
  }

  // ==================== VARIANTS ====================

  async createVariant(tenantId: string, dto: CreateVariantDto) {
    const { productId, tenantId: variantTenantId, ...variantData } = dto;

    const product = await this.prisma.product.findFirst({ where: { tenantId, id: productId } });
    if (!product) throw new NotFoundException('Produk tidak ditemukan');

    return this.prisma.variant.create({
      data: {
        ...variantData,
        productId,
        tenantId: variantTenantId || tenantId,
        attributes: variantData.attributes as any,
        dimensions: variantData.dimensions as any,
      },
    });
  }

  async updateVariant(tenantId: string, id: string, dto: UpdateVariantDto) {
    const existing = await this.prisma.variant.findFirst({ where: { tenantId, id } });
    if (!existing) throw new NotFoundException('Varian tidak ditemukan');

    return this.prisma.variant.update({
      where: { id },
      data: {
        ...dto,
        attributes: dto.attributes as any,
        dimensions: dto.dimensions as any,
      },
    });
  }

  async deleteVariant(tenantId: string, id: string) {
    const existing = await this.prisma.variant.findFirst({ where: { tenantId, id } });
    if (!existing) throw new NotFoundException('Varian tidak ditemukan');

    await this.prisma.variant.delete({ where: { id } });
    return { success: true };
  }

  // ==================== CATEGORIES ====================

  async createCategory(tenantId: string, dto: CreateCategoryDto) {
    const existing = await this.prisma.category.findFirst({ where: { tenantId, code: dto.code } });
    if (existing) throw new ConflictException('Kode kategori sudah digunakan');

    return this.prisma.category.create({
      data: { ...dto, tenantId },
    });
  }

  async findAllCategories(tenantId: string, params: PaginationParams) {
    const where = {
      tenantId,
      ...buildPrismaWhere(params.search, ['name', 'code']),
    };

    return paginate(
      await this.prisma.category.findMany({
        where,
        orderBy: buildPrismaOrderBy(params),
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        include: { children: true, _count: { select: { products: true } } },
      }),
      await this.prisma.category.count({ where }),
      params,
    );
  }

  async findCategoryById(tenantId: string, id: string) {
    const category = await this.prisma.category.findFirst({
      where: { tenantId, id },
      include: { children: true, parent: true },
    });
    if (!category) throw new NotFoundException('Kategori tidak ditemukan');
    return category;
  }

  async updateCategory(tenantId: string, id: string, dto: UpdateCategoryDto) {
    const existing = await this.prisma.category.findFirst({ where: { tenantId, id } });
    if (!existing) throw new NotFoundException('Kategori tidak ditemukan');

    return this.prisma.category.update({ where: { id }, data: dto });
  }

  async deleteCategory(tenantId: string, id: string) {
    const existing = await this.prisma.category.findFirst({ where: { tenantId, id } });
    if (!existing) throw new NotFoundException('Kategori tidak ditemukan');

    const hasChildren = await this.prisma.category.count({ where: { parentId: id } });
    if (hasChildren > 0) throw new BadRequestException('Kategori memiliki sub-kategori');

    await this.prisma.category.delete({ where: { id } });
    return { success: true };
  }

  // ==================== STOCK INITIALIZATION ====================

  async initializeStock(tenantId: string, variantId: string, outletId: string) {
    const variant = await this.prisma.variant.findFirst({ where: { tenantId, id: variantId } });
    if (!variant) throw new NotFoundException('Varian tidak ditemukan');

    const existing = await this.prisma.stock.findFirst({
      where: { tenantId, variantId, outletId },
    });

    if (existing) return existing;

    return this.prisma.stock.create({
      data: {
        tenantId,
        variantId,
        outletId,
        quantity: 0,
        minQuantity: 5,
        maxQuantity: 1000,
      },
    });
  }

  async ensureStock(tenantId: string, outletId: string) {
    const variants = await this.prisma.variant.findMany({
      where: { tenantId, isActive: true },
      include: { product: true },
    });

    const results = [];
    for (const variant of variants) {
      const stock = await this.initializeStock(tenantId, variant.id, outletId);
      results.push(stock);
    }
    return results;
  }
}
