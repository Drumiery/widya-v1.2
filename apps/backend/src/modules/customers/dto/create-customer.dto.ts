import { IsString, IsEmail, IsOptional, IsPhoneNumber, IsEnum, IsNumber, Min, IsArray } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { CustomerTier, Gender } from '@prisma/client';

export class CreateCustomerDto {
  @ApiProperty()
  @IsString()
  name: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsPhoneNumber('ID')
  phone?: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEmail()
  email?: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  address?: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @ApiProperty({ required: false, default: CustomerTier.REGULAR })
  @IsOptional()
  @IsEnum(CustomerTier)
  tier: CustomerTier = CustomerTier.REGULAR;

  @ApiProperty({ required: false, default: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  creditLimit: number = 0;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  notes?: string = '';

  @ApiProperty({ required: false, type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags: string[] = [];
}
