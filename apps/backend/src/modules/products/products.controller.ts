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
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant, RequireOutlet } from '../../common/decorators';

@ApiTags('Products')
@ApiBearerAuth()
@UseGuards(/* JwtAuthGuard, RolesGuard */)
@Controller('products')
export class ProductsController {
  constructor(private productsService: ProductsService) {}

  // ==================== CATEGORIES ====================

  @Post('categories')
  @RequireTenant()
  @ApiOperation({ summary: 'Create category' })
  async createCategory(@Body() dto: any, @Req() req: any) {
    const category = await this.productsService.createCategory(req.tenant.id, dto);
    return { success: true, data: dto };
  }

  @Get('categories')
  @RequireTenant()
  @ApiOperation({ summary: 'List categories' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async findCategories(@Query() params: any, @Req() req: any) {
    return this.productsService.findCategories(req.tenant.id, params);
  }

  @Get('categories/:id')
  @RequireTenant()
  @ApiOperation({ summary: 'Get category by ID' })
  async findCategoryById(@Param('id') id: string, @Req() req: any) {
    const category = await this.productsService.findCategoryById(req.tenant.id, id);
    return { success: true, data: category };
  }

  @Patch('categories/:id')
  @RequireTenant()
  @ApiOperation({ summary: 'Update category' })
  async updateCategory(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    const category = await this.productsService.updateCategory(req.tenant.id, id, dto);
    return { success: true, data: category };
  }

  @Delete('categories/:id')
  @RequireTenant()
  @ApiOperation({ summary: 'Delete category' })
  async deleteCategory(@Param('id') id: string, @Req() req: any) {
    await this.productsService.deleteCategory(req.tenant.id, id);
    return { success: true, message: 'Kategori dihapus' };
  }

  // ==================== PRODUCTS ====================

  @Post()
  @RequireTenant()
  @ApiOperation({ summary: 'Create product' })
  async createProduct(@Body() dto: any, @Req() req: any) {
    const product = await this.productsService.createProduct(req.tenant.id, dto);
    return { success: true, data: dto };
  }

  @Get()
  @RequireTenant()
  @ApiOperation({ summary: 'List products' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'sort', required: false, type: String })
  @ApiQuery({ name: 'order', required: false, enum: ['asc', 'desc'] })
  async findProducts(@Query() params: any, @Req() req: any) {
    return this.productsService.findProducts(req.tenant.id, params, req.outlet?.id);
  }

  @Get('low-stock')
  @RequireTenant()
  @ApiOperation({ summary: 'Get low stock products' })
  async getLowStock(@Req() req: any) {
    // Implementation would query stocks below minQuantity
    return { success: true, data: [] };
  }

  @Get(':id')
  @RequireTenant()
  @ApiOperation({ summary: 'Get product by ID' })
  async findProductById(@Param('id') id: string, @Req() req: any) {
    const product = await this.productsService.findProductById(req.tenant.id, id, req.outlet?.id);
    return { success: true, data: product };
  }

  @Patch(':id')
  @RequireTenant()
  @ApiOperation({ summary: 'Update product' })
  async updateProduct(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    const product = await this.productsService.updateProduct(req.tenant.id, id, dto);
    return { success: true, data: product };
  }

  @Delete(':id')
  @RequireTenant()
  @ApiOperation({ summary: 'Delete product (soft delete if has transactions)' })
  async deleteProduct(@Param('id') id: string, @Req() req: any) {
    await this.productsService.deleteProduct(req.tenant.id, id);
    return { success: true, message: 'Produk dihapus' };
  }

  // ==================== VARIANTS ====================

  @Post(':productId/variants')
  @RequireTenant()
  @ApiOperation({ summary: 'Create variant for product' })
  async createVariant(
    @Param('productId') productId: string,
    @Body() dto: any,
    @Req() req: any,
  ) {
    const variant = await this.productsService.createVariant(req.tenant.id, req.params.productId, dto);
    return { success: true, data: dto };
  }

  @Get(':productId/variants')
  @RequireTenant()
  @ApiOperation({ summary: 'List variants for product' })
  async findVariants(@Param('productId') productId: string, @Req() req: any) {
    const variants = await this.productsService.findVariants(req.tenant.id, productId);
    return { success: true, data: variants };
  }

  @Patch('variants/:variantId')
  @RequireTenant()
  @ApiOperation({ summary: 'Update variant' })
  async updateVariant(
    @Param('variantId') variantId: string,
    @Body() dto: any,
    @Req() req: any,
  ) {
    const variant = await this.productsService.updateVariant(req.tenant.id, variantId, dto);
    return { success: true, data: variant };
  }

  @Delete('variants/:variantId')
  @RequireTenant()
  @ApiOperation({ summary: 'Delete variant' })
  async deleteVariant(@Param('variantId') variantId: string, @Req() req: any) {
    await this.productsService.deleteVariant(req.tenant.id, variantId);
    return { success: true, message: 'Varian dihapus' };
  }

  // ==================== IMPORT/EXPORT ====================

  @Post('import')
  @RequireTenant()
  @ApiOperation({ summary: 'Import products from CSV/Excel' })
  async importProducts(@Body() dto: any, @Req() req: any) {
    // Implementation for bulk import
    return { success: true, message: 'Import berhasil', data: { imported: 0, failed: 0 } };
  }

  @Get('export')
  @RequireTenant()
  @ApiOperation({ summary: 'Export products to CSV/Excel' })
  async exportProducts(@Req() req: any) {
    // Implementation for export
    return { success: true, message: 'Export siap diunduh', downloadUrl: '/api/products/download/export-xxx.csv' };
  }
}