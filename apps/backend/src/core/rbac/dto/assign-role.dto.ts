import { IsString, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AssignRoleDto {
  @ApiProperty()
  @IsString()
  userId: string = '';

  @ApiProperty()
  @IsString()
  tenantId: string = '';

  @ApiProperty()
  @IsString()
  roleId: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  outletId?: string = '';

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  isDefault?: boolean = false;
}
