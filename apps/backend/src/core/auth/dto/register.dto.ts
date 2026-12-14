import { IsEmail, IsString, MinLength, IsOptional, IsPhoneNumber } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email: string = '';

  @ApiProperty({ example: 'John Doe' })
  @IsString()
  @MinLength(2)
  fullName: string = '';

  @ApiProperty({ example: 'password123' })
  @IsString()
  @MinLength(8)
  password: string = '';

  @ApiProperty({ example: '08123456789', required: false })
  @IsOptional()
  @IsPhoneNumber('ID')
  phone?: string = '';

  @ApiProperty({ example: 'my-store', description: 'Unique tenant slug' })
  @IsString()
  @MinLength(3)
  tenantSlug: string = '';

  @ApiProperty({ example: 'Toko Saya', required: false })
  @IsOptional()
  @IsString()
  tenantName?: string = '';

  @ApiProperty({ example: 'Cabang Utama', required: false })
  @IsOptional()
  @IsString()
  outletName?: string = '';
}
