import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { CreateVariantDto } from './dto/create-variant.dto';
import { UpdateVariantDto } from './dto/update-variant.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { JwtTenantGuard } from '../../common/guards/jwt-tenant.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant, CurrentTenant, CurrentUser } from '../../common/decorators';
import { PaginationParams, getPaginationParams } from '../../common/utils/pagination';

@ApiTags('Products')
@ApiBearerAuth()
@UseGuards(JwtTenantGuard, RolesGuard)
@Controller('products')
export class ProductsController {
  constructor(private productsService: ProductsService) {}

  // ==================== CATEGORIES ====================

  @Get('categories')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER', 'CASHIER', 'VIEWER')
  @ApiOperation({ summary: 'Get all categories' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async getCategories(@CurrentTenant() tenant: any, @Query() params: any) {
    const paginationParams = getPaginationParams(params);
    return this.productsService.findAllCategories(tenant.id, paginationParams);
  }

  @Post('categories')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Create category' })
  async createCategory(@CurrentTenant() tenant: any, @Body() dto: CreateCategoryDto) {
    return this.productsService.createCategory(tenant.id, dto);
  }

  @Patch('categories/:id')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Update category' })
  async updateCategory(@Param('id') id: string, @CurrentTenant() tenant: any, @Body() dto: UpdateCategoryDto) {
    return this.productsService.updateCategory(tenant.id, id, dto);
  }

  @Delete('categories/:id')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Delete category' })
  async deleteCategory(@Param('id') id: string, @CurrentTenant() tenant: any) {
    await this.productsService.deleteCategory(tenant.id, id);
    return { success: true, message: 'Kategori dihapus' };
  }

  // ==================== PRODUCTS ====================

  @Get()
  @RequireTenant()
  @Roles('OWNER', 'MANAGER', 'CASHIER', 'VIEWER')
  @ApiOperation({ summary: 'Get all products' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'categoryId', required: false, type: String })
  async findProducts(@CurrentTenant() tenant: any, @Query() params: any) {
    const paginationParams = getPaginationParams(params);
    return this.productsService.findAllProducts(tenant.id, paginationParams);
  }

  @Get(':id')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER', 'CASHIER', 'VIEWER')
  @ApiOperation({ summary: 'Get product by ID' })
  async findProductById(@Param('id') id: string, @CurrentTenant() tenant: any) {
    return this.productsService.findProductById(tenant.id, id);
  }

  @Post()
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Create product' })
  async createProduct(@CurrentTenant() tenant: any, @Body() dto: CreateProductDto) {
    return this.productsService.createProduct(tenant.id, dto);
  }

  @Patch(':id')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Update product' })
  async updateProduct(@Param('id') id: string, @CurrentTenant() tenant: any, @Body() dto: UpdateProductDto) {
    return this.productsService.updateProduct(tenant.id, id, dto);
  }

  @Delete(':id')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Delete product' })
  async deleteProduct(@Param('id') id: string, @CurrentTenant() tenant: any) {
    await this.productsService.deleteProduct(tenant.id, id);
    return { success: true, message: 'Produk dihapus' };
  }

  // ==================== VARIANTS ====================

  @Get(':productId/variants')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER', 'CASHIER', 'VIEWER')
  @ApiOperation({ summary: 'Get product variants' })
  async getVariants(@Param('productId') productId: string, @CurrentTenant() tenant: any) {
    const product = await this.productsService.findProductById(tenant.id, productId);
    return product.variants;
  }

  @Post(':productId/variants')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Create variant' })
  async createVariant(
    @Param('productId') productId: string,
    @CurrentTenant() tenant: any,
    @Body() dto: CreateVariantDto,
  ) {
    return this.productsService.createVariant(tenant.id, { ...dto, productId });
  }

  @Patch('variants/:variantId')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Update variant' })
  async updateVariant(
    @Param('variantId') variantId: string,
    @CurrentTenant() tenant: any,
    @Body() dto: UpdateVariantDto,
  ) {
    return this.productsService.updateVariant(tenant.id, variantId, dto);
  }

  @Delete('variants/:variantId')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Delete variant' })
  async deleteVariant(@Param('variantId') variantId: string, @CurrentTenant() tenant: any) {
    await this.productsService.deleteVariant(tenant.id, variantId);
    return { success: true, message: 'Varian dihapus' };
  }

  // ==================== IMPORT/EXPORT ====================

  @Post('import')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Import products from CSV/Excel' })
  async importProducts(@CurrentTenant() tenant: any, @Body() dto: any) {
    return { success: true, message: 'Import berhasil', data: { imported: 0, failed: 0 } };
  }

  @Get('export')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Export products to CSV/Excel' })
  async exportProducts(@CurrentTenant() tenant: any) {
    return { success: true, message: 'Export berhasil', data: [] };
  }
}
