import { IsString, IsNumber, IsOptional, MaxLength, IsUrl, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateVariantDto {
  @ApiPropertyOptional({ example: '5kg Baru' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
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

  @ApiPropertyOptional({ example: 75000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @ApiPropertyOptional({ example: 70000 })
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

  @ApiPropertyOptional({ example: { length: 20, width: 15, height: 10 } })
  @IsOptional()
  dimensions?: Record<string, any>;

  @ApiPropertyOptional({ example: { warna: 'Putih', ukuran: '5kg' } })
  @IsOptional()
  attributes?: Record<string, any>;

  @IsOptional()
  isActive?: boolean;

  @IsOptional()
  sortOrder?: number;
}
