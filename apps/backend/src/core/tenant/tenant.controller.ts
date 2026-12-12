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

import { TenantService } from './tenant.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant, ForbiddenException } from '../../common/decorators';

@ApiTags('Tenant')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('tenants')
export class TenantController {
  constructor(private tenantService: TenantService) {}

  @Post()
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Create new tenant (super admin only)' })
  async create(@Body() dto: CreateTenantDto, @Req() req: any) {
    const tenant = await this.tenantService.create(dto, req.user.sub);
    return { success: true, data: tenant };
  }

  @Get()
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'List all tenants (super admin only)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, type: String })
  async findAll(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    return this.tenantService.findAll({ page, limit, search, status });
  }

  @Get('me')
  @RequireTenant()
  @ApiOperation({ summary: 'Get current tenant info' })
  async me(@Req() req: any) {
    const tenant = await this.tenantService.findById(req.tenant.id);
    return { success: true, data: tenant };
  }

  @Get(':id')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Get tenant by ID (super admin only)' })
  async findById(@Param('id') id: string) {
    const tenant = await this.tenantService.findById(id);
    return { success: true, data: tenant };
  }

  @Get('slug/:slug')
  @ApiOperation({ summary: 'Get tenant by slug (public)' })
  async findBySlug(@Param('slug') slug: string) {
    const tenant = await this.tenantService.findBySlug(slug);
    return { success: true, data: tenant };
  }

  @Patch(':id')
  @Roles('SUPER_ADMIN', 'OWNER')
  @RequireTenant()
  @ApiOperation({ summary: 'Update tenant' })
  async update(@Param('id') id: string, @Body() dto: UpdateTenantDto, @Req() req: any) {
    if (req.membership?.role?.name !== 'SUPER_ADMIN' && req.membership?.tenantId !== id) {
      throw new ForbiddenException('Tidak memiliki akses ke tenant ini');
    }

    const tenant = await this.tenantService.update(id, dto);
    return { success: true, data: tenant };
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Delete tenant (super admin only)' })
  async delete(@Param('id') id: string) {
    await this.tenantService.delete(id);
    return { success: true, message: 'Tenant berhasil dihapus' };
  }

  @Get(':id/settings')
  @RequireTenant()
  @ApiOperation({ summary: 'Get tenant settings' })
  async getSettings(@Param('id') id: string, @Req() req: any) {
    if (req.membership?.tenantId !== id) {
      throw new ForbiddenException('Tidak memiliki akses');
    }

    const settings = await this.tenantService.getSettings(id);
    return { success: true, data: settings };
  }

  @Patch(':id/settings/:key')
  @RequireTenant()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Update tenant setting' })
  async updateSetting(
    @Param('id') id: string,
    @Param('key') key: string,
    @Body('value') value: any,
    @Req() req: any,
  ) {
    if (req.membership?.tenantId !== id) {
      throw new ForbiddenException('Tidak memiliki akses');
    }

    const setting = await this.tenantService.updateSetting(id, key, value);
    return { success: true, data: setting };
  }
}