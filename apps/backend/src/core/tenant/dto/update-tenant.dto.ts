import {
  IsString,
  IsOptional,
  MaxLength,
  IsEnum,
  Matches,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PlanType, TenantStatus } from '@prisma/client';

export class UpdateTenantDto {
  @ApiPropertyOptional({ example: 'Toko Makmur Jaya Baru' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ example: 'tokomakmurbaru' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  @Matches(/^[a-z0-9-]+$/, {
    message: 'Slug hanya boleh huruf kecil, angka, dan strip',
  })
  slug?: string;

  @ApiPropertyOptional({ example: 'tokoku.com' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9.-]+\.[a-z]{2,}$/i, {
    message: 'Format domain tidak valid',
  })
  domain?: string;

  @ApiPropertyOptional({ enum: PlanType, example: 'PROFESSIONAL' })
  @IsOptional()
  @IsEnum(['FREE', 'STARTER', 'PROFESSIONAL', 'ENTERPRISE'])
  plan?: PlanType;

  @ApiPropertyOptional({ enum: TenantStatus, example: 'ACTIVE' })
  @IsOptional()
  @IsEnum(['ACTIVE', 'SUSPENDED', 'TRIAL', 'EXPIRED'])
  status?: TenantStatus;

  @ApiPropertyOptional({ example: 'https://example.com/logo.png' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  logo?: string;

  @ApiPropertyOptional({ example: { theme: 'dark', language: 'id' } })
  @IsOptional()
  settings?: Record<string, any>;
}