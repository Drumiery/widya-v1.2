import { IsString, IsArray, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateRoleDto {
  @ApiProperty({ example: 'CUSTOM_MANAGER' })
  @IsString()
  @MaxLength(50)
  name: string;

  @ApiPropertyOptional({ example: 'Manajer custom dengan akses terbatas' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @ApiProperty({ example: ['product:read', 'product:create', 'stock:read'] })
  @IsArray()
  @IsString({ each: true })
  permissions: string[];
}