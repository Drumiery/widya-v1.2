import { IsString, IsOptional, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssignRoleDto {
  @ApiProperty({ example: 'user-uuid' })
  @IsString()
  @IsUUID()
  userId: string;

  @ApiProperty({ example: 'tenant-uuid' })
  @IsString()
  @IsUUID()
  tenantId: string;

  @ApiProperty({ example: 'role-uuid' })
  @IsString()
  @IsUUID()
  roleId: string;

  @ApiPropertyOptional({ example: 'outlet-uuid' })
  @IsOptional()
  @IsString()
  @IsUUID()
  outletId?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  isDefault?: boolean;
}