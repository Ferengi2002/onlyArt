import { IsString, IsNumber, IsOptional, Min, IsUUID, IsArray } from 'class-validator';

export class CreatePaymentDto {
  @IsUUID()
  transactionReference: string;

  @IsUUID()
  sellerReference: string;

  @IsOptional()
  @IsString()
  currency?: string = 'USD';

  @IsUUID()
  paymentMethodId: string;
}

// ✅ NUEVO DTO para pagos seguros internos
export class CreateInternalPaymentDto {
  @IsUUID()
  transactionReference: string;

  @IsUUID()
  sellerReference: string;

  @IsUUID()
  buyerReference: string;

  @IsArray()
  @IsUUID('4', { each: true })
  artworkIds: string[];

  @IsOptional()
  @IsUUID()
  paymentMethodId?: string;

  @IsOptional()
  @IsString()
  currency?: string = 'USD';
}