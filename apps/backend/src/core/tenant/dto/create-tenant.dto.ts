import {
  IsString,
  IsEmail,
  MinLength,
  MaxLength,
  IsOptional,
  IsEnum,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PlanType } from '@prisma/client';

export class CreateTenantDto {
  @ApiProperty({ example: 'Toko Makmur Jaya' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'tokomakmur' })
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  @Matches(/^[a-z0-9-]+$/, {
    message: 'Slug hanya boleh huruf kecil, angka, dan strip',
  })
  slug: string;

  @ApiPropertyOptional({ example: 'tokoku.com' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9.-]+\.[a-z]{2,}$/i, {
    message: 'Format domain tidak valid',
  })
  domain?: string;

  @ApiPropertyOptional({ enum: PlanType, example: 'STARTER' })
  @IsOptional()
  @IsEnum(['FREE', 'STARTER', 'PROFESSIONAL', 'ENTERPRISE'])
  plan?: 'FREE' | 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';

  @ApiProperty({ example: 'Budi Santoso' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  ownerName: string;

  @ApiProperty({ example: 'owner@tokoku.com' })
  @IsEmail()
  ownerEmail: string;

  @ApiProperty({ example: 'Password123!' })
  @IsString()
  @MinLength(8)
  @MaxLength(50)
  ownerPassword: string;

  @ApiPropertyOptional({ example: '081234567890' })
  @IsOptional()
  @IsString()
  @Matches(/^(\+62|62|0)8[1-9][0-9]{7,9}$/, {
    message: 'Format nomor HP Indonesia tidak valid',
  })
  ownerPhone?: string;

  @ApiPropertyOptional({ example: 'Cabang Utama' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  outletName?: string;
}