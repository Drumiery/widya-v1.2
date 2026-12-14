import { IsString, IsArray, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateRoleDto {
  @ApiProperty()
  @IsString()
  name: string = '';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string = '';

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  permissions: string[] = [];

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  isSystem?: boolean = false;
}
