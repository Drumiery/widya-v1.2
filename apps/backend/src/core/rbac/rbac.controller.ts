import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant, RequireOutlet } from '../../common/decorators';

import { RbacService } from './rbac.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { AssignRoleDto } from './dto/assign-role.dto';

@ApiTags('RBAC')
@Controller('rbac')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireTenant()
@RequireOutlet()
@ApiBearerAuth()
export class RbacController {
  constructor(private rbacService: RbacService) {}

  @Post('roles')
  @Roles('OWNER')
  @ApiOperation({ summary: 'Create role' })
  async createRole(
    @Req() req: Request,
    @Body() dto: CreateRoleDto,
  ) {
    const membership = req.membership as { tenantId: string } | undefined;
    if (!membership) throw new Error('Unauthorized');

    return this.rbacService.createRole(membership.tenantId, dto);
  }

  @Get('roles')
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Get all roles' })
  async getRoles(@Req() req: Request) {
    const membership = req.membership as { tenantId: string } | undefined;
    if (!membership) throw new Error('Unauthorized');

    return this.rbacService.getRoles(membership.tenantId);
  }

  @Get('roles/:id')
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Get role by ID' })
  async getRole(@Req() req: Request, @Param('id') id: string) {
    const membership = req.membership as { tenantId: string } | undefined;
    if (!membership) throw new Error('Unauthorized');

    return this.rbacService.getRole(membership.tenantId, id);
  }

  @Post('assign')
  @Roles('OWNER')
  @ApiOperation({ summary: 'Assign role to user' })
  async assignRole(
    @Req() req: Request,
    @Body() dto: AssignRoleDto,
  ) {
    const membership = req.membership as { tenantId: string } | undefined;
    if (!membership) throw new Error('Unauthorized');

    return this.rbacService.assignRole(membership.tenantId, dto);
  }

  @Get('users/:userId/roles')
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Get user roles' })
  async getUserRoles(@Req() req: Request, @Param('userId') userId: string) {
    const membership = req.membership as { tenantId: string } | undefined;
    if (!membership) throw new Error('Unauthorized');

    return this.rbacService.getUserRoles(membership.tenantId, userId);
  }

  @Get('permissions')
  @Roles('OWNER', 'MANAGER')
  @ApiOperation({ summary: 'Get all permissions' })
  async getPermissions(@Req() req: Request) {
    const membership = req.membership as { tenantId: string } | undefined;
    if (!membership) throw new Error('Unauthorized');

    return this.rbacService.getPermissions(membership.tenantId);
  }
}
