import { IsString, IsEnum, IsOptional, IsNumber, Min, Max, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentMethodType } from '../entities/payment-method.entity';

class BillingAddressDto {
  @IsString()
  street: string;

  @IsString()
  city: string;

  @IsString()
  state: string;

  @IsString()
  zipCode: string;

  @IsString()
  country: string;
}

export class PaymentMethodDto {
  @IsEnum(PaymentMethodType)
  type: PaymentMethodType;

  // Para tarjetas
  @IsOptional()
  @IsString()
  cardNumber?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(12)
  expiryMonth?: number;

  @IsOptional()
  @IsNumber()
  @Min(2024)
  expiryYear?: number;

  @IsOptional()
  @IsString()
  cvv?: string;

  @IsOptional()
  @IsString()
  holderName?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => BillingAddressDto)
  billingAddress?: BillingAddressDto;

  // Para otros métodos
  @IsOptional()
  bankAccount?: {
    routingNumber: string;
    accountNumber: string;
    bankName: string;
  };

  @IsOptional()
  digitalWallet?: {
    walletType: string;
    accountId: string;
  };
}