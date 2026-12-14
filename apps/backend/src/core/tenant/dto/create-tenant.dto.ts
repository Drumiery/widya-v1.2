import { IsString, IsEmail, IsOptional, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateTenantDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  name: string = '';

  @ApiProperty()
  @IsString()
  @MinLength(3)
  slug: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  domain?: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  logo?: string = '';

  @ApiProperty()
  @IsString()
  @MinLength(2)
  ownerName: string = '';

  @ApiProperty()
  @IsEmail()
  ownerEmail: string = '';

  @ApiProperty()
  @IsString()
  @MinLength(8)
  ownerPassword: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  ownerPhone?: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  outletName?: string = '';
}
