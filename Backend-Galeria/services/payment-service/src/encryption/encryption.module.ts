import { Module } from '@nestjs/common';
import { PaymentEncryptionService } from './payment-encryption.service';

@Module({
  providers: [PaymentEncryptionService],
  exports: [PaymentEncryptionService],
})
export class EncryptionModule {}