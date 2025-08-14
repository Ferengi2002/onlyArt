import { Controller, Get, Param, Logger } from '@nestjs/common';
import { PaymentService } from './payment.service';

@Controller('payments/internal')
export class InternalPaymentController {
  private readonly logger = new Logger(InternalPaymentController.name);

  constructor(private readonly paymentService: PaymentService) {}

  @Get(':id/status')
  async getPaymentStatus(@Param('id') id: string) {
    this.logger.log(`Internal status check for payment: ${id}`);
    
    try {
      return await this.paymentService.getPaymentStatus(id);
    } catch (error) {
      this.logger.error(`Failed to get payment status for ${id}:`, error.message);
      throw error;
    }
  }
}