import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentEscrow, EscrowStatus } from './entities/payment-escrow.entity';

@Injectable()
export class EscrowService {
  private readonly logger = new Logger(EscrowService.name);

  constructor(
    @InjectRepository(PaymentEscrow)
    private readonly escrowRepository: Repository<PaymentEscrow>,
  ) {}

  async createEscrow(paymentId: string, amount: number): Promise<PaymentEscrow> {
    const escrow = this.escrowRepository.create({
      paymentId,
      amount,
      status: EscrowStatus.HELD,
      releaseAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 días
    });

    const savedEscrow = await this.escrowRepository.save(escrow);
    this.logger.log(`Escrow created for payment ${paymentId}: ${amount}`);
    
    return savedEscrow;
  }

  async releaseEscrow(paymentId: string): Promise<void> {
    const escrow = await this.escrowRepository.findOne({
      where: { paymentId, status: EscrowStatus.HELD },
    });

    if (escrow) {
      escrow.status = EscrowStatus.RELEASED;
      escrow.releasedAt = new Date();
      await this.escrowRepository.save(escrow);
      
      this.logger.log(`Escrow released for payment ${paymentId}`);
    }
  }

  async refundEscrow(paymentId: string): Promise<void> {
    const escrow = await this.escrowRepository.findOne({
      where: { paymentId, status: EscrowStatus.HELD },
    });

    if (escrow) {
      escrow.status = EscrowStatus.REFUNDED;
      escrow.refundedAt = new Date();
      await this.escrowRepository.save(escrow);
      
      this.logger.log(`Escrow refunded for payment ${paymentId}`);
    }
  }
}