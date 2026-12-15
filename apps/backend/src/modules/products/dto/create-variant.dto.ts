import {
  IsString,
  IsNumber,
  IsOptional,
  IsUUID,
  Min,
  MaxLength,
  IsUrl,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateVariantDto {
  @ApiProperty({ example: '5kg' })
  @IsString()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'BRG-BERAS-5KG' })
  @IsString()
  @MaxLength(50)
  sku: string;

  @ApiPropertyOptional({ example: '8999999123456' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  barcode?: string;

  @ApiProperty({ example: 75000 })
  @IsNumber()
  @Min(0)
  price: number;

  @ApiPropertyOptional({ example: 65000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  compareAtPrice?: number;

  @ApiPropertyOptional({ example: 60000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  costPrice?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  weight?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  minStock?: number;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxStock?: number;

  @ApiPropertyOptional({ example: { length: 20, width: 15, height: 10 } })
  @IsOptional()
  dimensions?: Record<string, any>;

  @ApiPropertyOptional({ example: { warna: 'Putih', ukuran: '5kg' } })
  @IsOptional()
  attributes?: Record<string, any>;

  @ApiPropertyOptional({ example: 'uuid-product' })
  @IsUUID()
  productId: string;

  @ApiPropertyOptional({ example: 'uuid-tenant' })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}
