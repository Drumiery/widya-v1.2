import { IsString, IsEmail, IsOptional, IsPhoneNumber, IsEnum, IsNumber, Min, IsArray, Matches, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { CustomerTier, Gender } from '@prisma/client';

export class UpdateCustomerDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string = '';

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

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEnum(CustomerTier)
  tier?: CustomerTier;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  creditLimit?: number = 0;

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
