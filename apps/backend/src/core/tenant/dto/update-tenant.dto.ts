import { IsString, IsOptional, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateTenantDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  domain?: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  logo?: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MinLength(2)
  outletName?: string = '';
}
