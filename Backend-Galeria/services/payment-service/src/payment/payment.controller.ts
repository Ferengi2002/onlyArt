// services/payment-service/src/payment/payment.controller.ts - COMPLETO

import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
  UseGuards,
  Req,
  Logger
} from '@nestjs/common';
import { PaymentService } from './payment.service';
import { CreatePaymentDto, CreateInternalPaymentDto } from './dto/create-payment.dto';
import { PaymentMethodDto } from './dto/payment-method.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PaymentType } from './entities/payment.entity';

@Controller('payments')
export class PaymentController {
  private readonly logger = new Logger(PaymentController.name);

  constructor(private readonly paymentService: PaymentService) { }

  // ==========================================
  // 🔒 ENDPOINT SEGURO PRINCIPAL
  // ==========================================
  
  /**
   * ✅ ENDPOINT SEGURO para Transaction Service
   * Este es el endpoint que USA createSecurePayment internamente
   */
  @Post('internal/secure')
  async processSecureInternalPayment(@Body() securePaymentData: CreateInternalPaymentDto) {
    this.logger.log('🔒 SECURE PAYMENT REQUEST received');
    this.logger.log(`📊 Processing ${securePaymentData.artworkIds?.length || 0} artworks`);
    
    // ✅ Este método llama internamente a createSecurePayment()
    return this.paymentService.processSecureInternalPayment(securePaymentData);
  }

  // ==========================================
  // 📊 ENDPOINTS DE ESTADO (INTERNAL)
  // ==========================================

  /**
   * Obtener estado de un pago (para Transaction Service)
   */
  @Get('internal/:id/status')
  async getPaymentStatusInternal(@Param('id') id: string) {
    this.logger.log(`Internal status check for payment: ${id}`);
    return this.paymentService.getPaymentStatus(id);
  }

  // ==========================================
  // 👤 ENDPOINTS PARA USUARIOS (FRONTEND)
  // ==========================================

  /**
   * Crear pago directo (legacy - para casos especiales)
   */
  @Post()
  @UseGuards(JwtAuthGuard)
  async createPayment(@Body() createPaymentDto: CreatePaymentDto, @Req() req: any) {
    this.logger.log(`Creating direct payment for user: ${req.user.id}`);
    this.logger.warn(`⚠️  Using legacy payment endpoint - recommend using secure flow`);
    return this.paymentService.createPayment(createPaymentDto, req.user.id);
  }

  /**
   * Agregar método de pago
   */
  @Post('methods')
  @UseGuards(JwtAuthGuard)
  async addPaymentMethod(@Body() paymentMethodDto: PaymentMethodDto, @Req() req: any) {
    this.logger.log(`Adding payment method for user: ${req.user.id}`);
    return this.paymentService.addPaymentMethod(paymentMethodDto, req.user.id);
  }

  /**
   * Obtener métodos de pago del usuario
   */
  @Get('methods')
  @UseGuards(JwtAuthGuard)
  async getPaymentMethods(@Req() req: any) {
    return this.paymentService.getUserPaymentMethods(req.user.id);
  }

  /**
   * Obtener historial de pagos
   */
  @Get('history')
  @UseGuards(JwtAuthGuard)
  async getPaymentHistory(
    @Query('type') type: PaymentType,
    @Req() req: any
  ) {
    return this.paymentService.getUserPayments(req.user.id, type);
  }

  /**
   * Obtener detalles de un pago específico
   */
  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async getPayment(@Param('id') id: string, @Req() req: any) {
    return this.paymentService.getPaymentDetails(id, req.user.id);
  }

  /**
   * Liberar escrow (para vendedores)
   */
  @Patch(':id/release-escrow')
  @UseGuards(JwtAuthGuard)
  async releaseEscrow(@Param('id') id: string, @Req() req: any) {
    await this.paymentService.releaseEscrow(id, req.user.id);
    return { message: 'Escrow released successfully' };
  }

  /**
   * Solicitar reembolso
   */
  @Post(':id/refund')
  @UseGuards(JwtAuthGuard)
  async requestRefund(@Param('id') id: string, @Req() req: any) {
    return this.paymentService.requestRefund(id, req.user.id);
  }

  // ==========================================
  // 🔗 WEBHOOKS EXTERNOS
  // ==========================================

  /**
   * Webhook para procesadores externos (Stripe, PayPal, etc.)
   */
  @Post('webhook/:processor')
  async handleWebhook(
    @Param('processor') processor: string,
    @Body() webhookData: any
  ) {
    this.logger.log(`Webhook received from ${processor}`);
    return this.paymentService.handleWebhook(processor, webhookData);
  }
}