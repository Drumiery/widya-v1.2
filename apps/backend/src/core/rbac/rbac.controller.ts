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

import { RbacService } from './rbac.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AssignRoleDto } from './dto/assign-role.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant } from '../../common/decorators';

@ApiTags('RBAC')
@ApiBearerAuth()
@UseGuards(/* JwtAuthGuard, RolesGuard */)
@Controller('rbac')
export class RbacController {
  constructor(private rbacService: RbacService) {}

  // ==================== ROLES ====================

  @Post('roles')
  @ApiOperation({ summary: 'Create new role' })
  async createRole(@Body() dto: CreateRoleDto) {
    const role = await this.rbacService.createRole(dto);
    return { success: true, data: role };
  }

  @Get('roles')
  @ApiOperation({ summary: 'List all roles' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async findAllRoles() {
    const roles = await this.rbacService.findAllRoles();
    return { success: true, data: roles };
  }

  @Get('roles/permissions')
  @ApiOperation({ summary: 'Get all system permissions' })
  async getPermissions() {
    const permissions = this.rbacService.getSystemPermissions();
    return { success: true, data: permissions };
  }

  @Get('roles/:id')
  @ApiOperation({ summary: 'Get role by ID' })
  async findRoleById(@Param('id') id: string) {
    const role = await this.rbacService.findRoleById(id);
    return { success: true, data: role };
  }

  @Patch('roles/:id')
  @ApiOperation({ summary: 'Update role' })
  async updateRole(@Param('id') id: string, @Body() dto: UpdateRoleDto) {
    const role = await this.rbacService.updateRole(id, dto);
    return { success: true, data: role };
  }

  @Delete('roles/:id')
  @ApiOperation({ summary: 'Delete role' })
  async deleteRole(@Param('id') id: string) {
    await this.rbacService.deleteRole(id);
    return { success: true, message: 'Role berhasil dihapus' };
  }

  @Get('roles/:id/permissions')
  @ApiOperation({ summary: 'Get role permissions' })
  async getRolePermissions(@Param('id') id: string) {
    const permissions = await this.rbacService.getRolePermissions(id);
    return { success: true, data: permissions };
  }

  // ==================== MEMBERSHIPS ====================

  @Post('memberships')
  @ApiOperation({ summary: 'Assign role to user' })
  async assignRole(@Body() dto: AssignRoleDto) {
    const membership = await this.rbacService.assignRole(dto);
    return { success: true, data: membership };
  }

  @Get('memberships/user/:userId')
  @ApiOperation({ summary: 'Get user memberships' })
  async getUserMemberships(@Param('userId') userId: string) {
    const memberships = await this.rbacService.getUserMemberships(userId);
    return { success: true, data: memberships };
  }

  @Get('memberships/tenant/:tenantId')
  @ApiOperation({ summary: 'Get tenant members' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getTenantMembers(
    @Param('tenantId') tenantId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const members = await this.rbacService.getTenantMembers(tenantId);
    return { success: true, data: members };
  }

  @Get('memberships/outlet/:outletId')
  @ApiOperation({ summary: 'Get outlet members' })
  async getOutletMembers(@Param('outletId') outletId: string) {
    const members = await this.rbacService.getOutletMembers(outletId);
    return { success: true, data: members };
  }

  @Delete('memberships/:userId/:tenantId')
  @ApiOperation({ summary: 'Remove user from tenant' })
  async removeMembership(
    @Param('userId') userId: string,
    @Param('tenantId') tenantId: string,
    @Query('outletId') outletId?: string,
  ) {
    await this.rbacService.removeMembership(userId, tenantId, outletId);
    return { success: true, message: 'Membership dihapus' };
  }
}