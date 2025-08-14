import { IsString, IsEmail, IsOptional, MaxLength } from 'class-validator';

export class CreateIdentityDto {
  @IsString()
  userReference: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  fullName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsString()
  billingInfo?: string;
}