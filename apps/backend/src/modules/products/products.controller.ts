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
  Req,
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

  @Get('categories')
  @RequireTenant()
  @ApiOperation({ summary: 'Get all categories' })
  @ApiQuery({ name: 'search', required: false, type: String })
  async getCategories(@Req() req: any, @Query('search') search?: string) {
    return this.productsService.getCategories(req.tenant.id, search);
  }

  @Post('categories')
  @RequireTenant()
  @ApiOperation({ summary: 'Create category' })
  async createCategory(@Req() req: any, @Body() dto: { name: string; code: string; description?: string; parentId?: string }) {
    return this.productsService.createCategory(req.tenant.id, dto);
  }

  @Patch('categories/:id')
  @RequireTenant()
  @ApiOperation({ summary: 'Update category' })
  async updateCategory(@Param('id') id: string, @Req() req: any, @Body() dto: { name?: string; code?: string; description?: string; parentId?: string }) {
    return this.productsService.updateCategory(req.tenant.id, id, dto);
  }

  @Delete('categories/:id')
  @RequireTenant()
  @ApiOperation({ summary: 'Delete category' })
  async deleteCategory(@Param('id') id: string, @Req() req: any) {
    await this.productsService.deleteCategory(req.tenant.id, id);
    return { success: true, message: 'Kategori dihapus' };
  }

  // ==================== PRODUCTS ====================

  @Get()
  @RequireTenant()
  @ApiOperation({ summary: 'Get all products' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'categoryId', required: false, type: String })
  async findProducts(@Req() req: any, @Query() params: any) {
    return this.productsService.findProducts(req.tenant.id, params);
  }

  @Get(':id')
  @RequireTenant()
  @ApiOperation({ summary: 'Get product by ID' })
  async findProductById(@Param('id') id: string, @Req() req: any) {
    return this.productsService.findProductById(req.tenant.id, id);
  }

  @Post()
  @RequireTenant()
  @ApiOperation({ summary: 'Create product' })
  async createProduct(@Req() req: any, @Body() dto: CreateProductDto) {
    return this.productsService.createProduct(req.tenant.id, req.user.sub, dto);
  }

  @Patch(':id')
  @RequireTenant()
  @ApiOperation({ summary: 'Update product' })
  async updateProduct(@Param('id') id: string, @Req() req: any, @Body() dto: UpdateProductDto) {
    return this.productsService.updateProduct(req.tenant.id, id, dto);
  }

  @Delete(':id')
  @RequireTenant()
  @ApiOperation({ summary: 'Delete product' })
  async deleteProduct(@Param('id') id: string, @Req() req: any) {
    await this.productsService.deleteProduct(req.tenant.id, id);
    return { success: true, message: 'Produk dihapus' };
  }

  // ==================== VARIANTS ====================

  @Get(':productId/variants')
  @RequireTenant()
  @ApiOperation({ summary: 'Get product variants' })
  async getVariants(@Param('productId') productId: string, @Req() req: any) {
    return this.productsService.getVariants(req.tenant.id, productId);
  }

  @Post(':productId/variants')
  @RequireTenant()
  @ApiOperation({ summary: 'Create variant' })
  async createVariant(@Param('productId') productId: string, @Req() req: any, @Body() dto: CreateVariantDto) {
    return this.productsService.createVariant(req.tenant.id, productId, dto);
  }

  @Patch('variants/:variantId')
  @RequireTenant()
  @ApiOperation({ summary: 'Update variant' })
  async updateVariant(@Param('variantId') variantId: string, @Req() req: any, @Body() dto: UpdateVariantDto) {
    return this.productsService.updateVariant(req.tenant.id, variantId, dto);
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
    // Implementation for bulk export
    return { success: true, message: 'Export berhasil', data: [] };
  }
}
