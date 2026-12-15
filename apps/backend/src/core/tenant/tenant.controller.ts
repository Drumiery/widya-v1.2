import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant, RequireOutlet, CurrentUser } from '../../common/decorators';

import { TenantService } from './tenant.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';

@ApiTags('Tenant')
@Controller('tenants')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireTenant()
@ApiBearerAuth()
export class TenantController {
  constructor(private tenantService: TenantService) {}

  @Post()
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Create tenant (Super Admin only)' })
  async createTenant(@Body() dto: CreateTenantDto) {
    return this.tenantService.createTenant(dto);
  }

  @Get()
  @Roles('SUPER_ADMIN')
  @ApiOperation({ summary: 'Get all tenants (Super Admin only)' })
  async getTenants() {
    return this.tenantService.getTenants();
  }

  @Get('me')
  @RequireTenant()
  @RequireOutlet()
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Get current tenant' })
  async getMyTenant(@Req() req: Request) {
    const tenant = req.tenant;
    if (!tenant) throw new ForbiddenException('Tenant tidak ditemukan');
    return this.tenantService.getTenantById(tenant.id);
  }

  @Get(':id')
  @RequireTenant()
  @Roles('SUPER_ADMIN', 'OWNER')
  @ApiOperation({ summary: 'Get tenant by ID' })
  async getTenant(@CurrentUser() user: any, @Req() req: Request, @Param('id') id: string) {
    const membership = req.membership;
    const isSuperAdmin = user?.isSuperAdmin;

    if (!isSuperAdmin && membership?.tenantId !== id) {
      throw new ForbiddenException('Tidak memiliki akses ke tenant ini');
    }

    return this.tenantService.getTenantById(id);
  }

  @Post(':id')
  @RequireTenant()
  @Roles('SUPER_ADMIN', 'OWNER')
  @ApiOperation({ summary: 'Update tenant' })
  async updateTenant(
    @CurrentUser() user: any,
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: UpdateTenantDto,
  ) {
    const membership = req.membership;
    const isSuperAdmin = user?.isSuperAdmin;

    if (!isSuperAdmin && membership?.tenantId !== id) {
      throw new ForbiddenException('Tidak memiliki akses ke tenant ini');
    }

    return this.tenantService.updateTenant(id, dto);
  }
}
