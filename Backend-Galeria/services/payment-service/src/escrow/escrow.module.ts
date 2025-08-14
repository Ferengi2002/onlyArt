import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EscrowService } from './escrow.service'; 
import { PaymentEscrow } from './entities/payment-escrow.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([PaymentEscrow]),
    // SIN ScheduleModule por ahora
  ],
  providers: [EscrowService],
  exports: [EscrowService],
})
export class EscrowModule {}