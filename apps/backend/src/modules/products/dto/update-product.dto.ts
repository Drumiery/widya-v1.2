import { IsString, IsOptional, IsNumber, IsEnum, IsUUID, Min, MaxLength, IsUrl } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ProductType } from '@prisma/client';

export class UpdateProductDto {
  @ApiPropertyOptional({ example: 'Beras Premium 5kg Baru' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ example: 'BRG-BERAS-5KG-BARU' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  sku?: string;

  @ApiPropertyOptional({ example: '8999999123456' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  barcode?: string;

  @ApiPropertyOptional({ example: 'Beras premium kualitas terbaik v2' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ enum: ProductType, example: 'VARIANT' })
  @IsOptional()
  @IsEnum(['SIMPLE', 'VARIANT', 'BUNDLE', 'SERVICE', 'DIGITAL'])
  type?: ProductType;

  @ApiPropertyOptional({ example: 'kg' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  baseUnit?: string;

  @ApiPropertyOptional({ example: 'uuid-category' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ example: 'uuid-outlet' })
  @IsOptional()
  @IsUUID()
  outletId?: string;

  @ApiPropertyOptional({ example: 'https://example.com/image.jpg' })
  @IsOptional()
  @IsUrl()
  image?: string;

  @ApiPropertyOptional({ example: ['https://example.com/img1.jpg', 'https://example.com/img2.jpg'] })
  @IsOptional()
  images?: string[];

  @IsOptional()
  isActive?: boolean;

  @IsOptional()
  sortOrder?: number;
}