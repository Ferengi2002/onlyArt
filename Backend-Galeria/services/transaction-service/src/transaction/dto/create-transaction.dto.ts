import { IsString, IsArray, IsNumber, Min, IsOptional, IsUUID } from 'class-validator';

export class CreateTransactionDto {
  @IsArray()
  @IsString({ each: true })
  artworkIds: string[];

  @IsUUID()
  paymentMethodId?: string;
  
  @IsString()
  paymentMethod: string;
}