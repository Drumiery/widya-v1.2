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

import { OutletsService } from './outlets.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, RequireTenant, RequireOutlet } from '../../common/decorators';

@ApiTags('Outlets')
@ApiBearerAuth()
@UseGuards(/* JwtAuthGuard, RolesGuard */)
@Controller('outlets')
export class OutletsController {
  constructor(private outletsService: OutletsService) {}

  @Post()
  @RequireTenant()
  @ApiOperation({ summary: 'Create outlet' })
  async createOutlet(@Body() dto: any, @Req() req: any) {
    const outlet = await this.outletsService.createOutlet(req.tenant.id, dto);
    return { success: true, data: outlet };
  }

  @Get()
  @RequireTenant()
  @ApiOperation({ summary: 'List outlets' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async findOutlets(@Query() params: any, @Req() req: any) {
    return this.outletsService.findOutlets(req.tenant.id, params);
  }

  @Get(':id')
  @RequireTenant()
  @ApiOperation({ summary: 'Get outlet by ID' })
  async findById(@Param('id') id: string, @Req() req: any) {
    const outlet = await this.outletsService.findOutletById(req.tenant.id, id);
    return { success: true, data: outlet };
  }

  @Patch(':id')
  @RequireTenant()
  @ApiOperation({ summary: 'Update outlet' })
  async update(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    const outlet = await this.outletsService.updateOutlet(req.tenant.id, id, dto);
    return { success: true, data: outlet };
  }

  @Delete(':id')
  @RequireTenant()
  @ApiOperation({ summary: 'Delete outlet' })
  async delete(@Param('id') id: string, @Req() req: any) {
    await this.outletsService.deleteOutlet(req.tenant.id, id);
    return { success: true, message: 'Outlet dihapus' };
  }

  @Patch(':id/set-main')
  @RequireTenant()
  @ApiOperation({ summary: 'Set as main outlet' })
  async setMain(@Param('id') id: string, @Req() req: any) {
    const outlet = await this.outletsService.setMainOutlet(req.tenant.id, id);
    return { success: true, data: outlet };
  }

  // ==================== OUTLET SETTINGS ====================

  @Get(':id/settings')
  @RequireTenant()
  @ApiOperation({ summary: 'Get outlet settings' })
  async getSettings(@Param('id') id: string, @Req() req: any) {
    const settings = await this.outletsService.getSettings(id);
    return { success: true, data: settings };
  }

  @Patch(':id/settings')
  @RequireTenant()
  @ApiOperation({ summary: 'Update outlet settings (tax, receipt, printer, etc)' })
  async updateSettings(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    const settings = await this.outletsService.updateSettings(id, dto);
    return { success: true, data: settings };
  }
}