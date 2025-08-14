import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Payment, PaymentStatus, PaymentType } from './entities/payment.entity';
import { PaymentMethod } from './entities/payment-method.entity';
import { CreateInternalPaymentDto, CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentMethodDto } from './dto/payment-method.dto';
import { PaymentEncryptionService } from '../encryption/payment-encryption.service';
import { EscrowService } from '../escrow/escrow.service';
import * as crypto from 'crypto';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { ValidatedArtwork, ArtworkResponse } from './interfaces/artwork.interface';
import { PaymentValidationHelper } from './utils/validation-helpers';

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private readonly PLATFORM_FEE_PERCENTAGE = 0.05; // 5%
  private readonly artworkServiceUrl = process.env.ARTWORK_SERVICE_URL || 'http://localhost:3004';


  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    @InjectRepository(PaymentMethod)
    private readonly paymentMethodRepository: Repository<PaymentMethod>,
    private readonly encryptionService: PaymentEncryptionService,
    private readonly escrowService: EscrowService,
    private readonly httpService: HttpService,
  ) { }



  async processSecureInternalPayment(paymentData: CreateInternalPaymentDto): Promise<any> {
    const { transactionReference, sellerReference, buyerReference, artworkIds } = paymentData;

    this.logger.log(`🔒 Processing SECURE internal payment for transaction: ${transactionReference}`);
    this.logger.log(`📊 Artwork IDs to validate: ${artworkIds.join(', ')}`);

    try {
      // ✅ VALIDACIÓN INICIAL
      PaymentValidationHelper.validateInternalPaymentData(paymentData);

      // ✅ SEGURIDAD CRÍTICA: Consultar precios reales desde artwork service
      const realArtworkPrices = await this.getRealArtworkPrices(artworkIds);

      // ✅ CALCULAR precio total REAL
      const realTotalAmount = realArtworkPrices.reduce((sum, artwork) => {
        this.logger.log(`✅ Real price for ${artwork.id}: ${artwork.price}`);
        return sum + artwork.price;
      }, 0);

      this.logger.log(`🔒 SECURE total amount calculated: ${realTotalAmount}`);

      // ✅ VALIDACIONES DE SEGURIDAD
      for (const artwork of realArtworkPrices) {
        PaymentValidationHelper.validateArtworkForPurchase(artwork, sellerReference);
      }

      // ✅ Crear método de pago temporal para procesamiento interno
      const temporaryPaymentMethod = this.createTemporaryPaymentMethod(buyerReference);

      // ✅ Crear pago con el precio REAL validado
      const payment = await this.createSecurePayment({
        transactionReference,
        buyerReference,
        sellerReference,
        amount: realTotalAmount, // ✅ Precio real desde la DB
        currency: 'USD',
        artworkDetails: realArtworkPrices, // Para logs de auditoría
      }, temporaryPaymentMethod);

      return payment;

    } catch (error) {
      this.logger.error(`❌ SECURE payment processing failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * ✅ SEGURIDAD: Consultar precios reales desde artwork service
   */
  private async getRealArtworkPrices(artworkIds: string[]): Promise<ValidatedArtwork[]> {
    const artworkDetails: ValidatedArtwork[] = []; // ✅ TIPADO CORRECTO

    for (const artworkId of artworkIds) {
      try {
        this.logger.log(`🔍 Fetching REAL price for artwork: ${artworkId}`);

        const response = await firstValueFrom(
          this.httpService.get(`${this.artworkServiceUrl}/artworks/internal/${artworkId}`, {
            timeout: 10000,
            headers: {
              'x-internal-token': process.env.INTERNAL_API_TOKEN || 'internal-payment-service',
            }
          })
        );

        const artwork: ArtworkResponse = response.data; // ✅ TIPADO CORRECTO

        if (!artwork) {
          throw new Error(`Artwork ${artworkId} not found`);
        }

        this.logger.log(`✅ Real artwork data:`, {
          id: artwork.id,
          title: artwork.title,
          price: artwork.price,
          isForSale: artwork.isForSale,
          status: artwork.status,
          authorReference: artwork.authorReference,
        });

        artworkDetails.push({
          id: artwork.id,
          title: artwork.title,
          price: PaymentValidationHelper.convertPriceSafely(artwork.price), // ✅ CONVERSIÓN SEGURA
          isForSale: artwork.isForSale,
          status: artwork.status,
          authorReference: artwork.authorReference,
        });

      } catch (error) {
        this.logger.error(`❌ Failed to fetch artwork ${artworkId}:`, error.message);
        throw new BadRequestException(`Could not validate artwork ${artworkId}: ${error.message}`);
      }
    }

    return artworkDetails;
  }

  /**
   * ✅ Crear pago con validaciones de seguridad
   */
  private async createSecurePayment(
    paymentData: {
      transactionReference: string;
      buyerReference: string;
      sellerReference: string;
      amount: number;
      currency: string;
      artworkDetails: ValidatedArtwork[]; // ✅ TIPADO CORRECTO
    },
    paymentMethod: PaymentMethod
  ): Promise<Payment> {
    
    const { transactionReference, buyerReference, sellerReference, amount, currency, artworkDetails } = paymentData;

    // ✅ VALIDAR que el amount es positivo
    if (amount <= 0) {
      throw new BadRequestException(`Invalid payment amount: ${amount}`);
    }

    // ✅ Calcular comisiones
    const platformFee = amount * this.PLATFORM_FEE_PERCENTAGE;
    const sellerAmount = amount - platformFee;

    // ✅ Generar hash único
    const paymentHash = crypto.randomBytes(16).toString('hex');

    // ✅ Crear metadata de auditoría ENCRIPTADA
    const auditMetadata = {
      securityValidated: true,
      artworkCount: artworkDetails.length,
      artworkTitles: artworkDetails.map(a => a.title),
      realPriceCalculation: artworkDetails.map(a => ({ id: a.id, price: a.price })),
      validationTimestamp: new Date(),
      processingMethod: 'secure_internal'
    };

    const encryptedMetadata = this.encryptionService.encryptMetadata(auditMetadata);

    // ✅ Crear pago
    const payment = this.paymentRepository.create({
      transactionReference,
      buyerReference,
      sellerReference,
      amount,
      platformFee,
      sellerAmount,
      currency,
      type: PaymentType.PURCHASE,
      status: PaymentStatus.PENDING,
      encryptedPaymentMethod: paymentMethod.encryptedData,
      paymentMethodHash: paymentMethod.dataHash,
      paymentHash,
      isEscrow: true,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30 minutos
      encryptedMetadata, // ✅ Metadata de auditoría encriptada
      auditLog: [{
        timestamp: new Date(),
        action: 'CREATED_SECURE',
        status: PaymentStatus.PENDING,
        note: `Secure payment for ${artworkDetails.length} artworks`,
      }],
    });

    const savedPayment = await this.paymentRepository.save(payment);

    this.logger.log(`✅ SECURE payment created: ${savedPayment.id} for $${amount}`);

    // ✅ Procesar pago automáticamente
    await this.processPayment(savedPayment.id);

    return savedPayment;
  }

  /**
   * ✅ Crear método de pago temporal para procesamientos internos
   */
  private createTemporaryPaymentMethod(userReference: string): PaymentMethod {
    return this.paymentMethodRepository.create({
      userReference,
      type: 'credit_card' as any,
      encryptedData: this.encryptionService.encryptPaymentMethod({
        type: 'credit_card',
        cardNumber: '4242424242424242', // Tarjeta de prueba
        expiryMonth: 12,
        expiryYear: 2025,
        cvv: '123',
      }),
      dataHash: 'secure_internal_payment_method',
      lastFourDigits: '4242',
      cardBrand: 'visa',
      isActive: true,
    });
  }


  /**
   * ✅ Procesar pago con procesador externo (igual que antes)
   */
  private async processPayment(paymentId: string): Promise<void> {
    const payment = await this.paymentRepository.findOne({ where: { id: paymentId } });
    if (!payment) throw new NotFoundException('Payment not found');

    try {
      await this.updatePaymentStatus(paymentId, PaymentStatus.PROCESSING);

      const paymentMethodData = this.encryptionService.decryptPaymentMethod(payment.encryptedPaymentMethod);

      // Simular procesamiento con procesador externo
      const processorResult = await this.simulateExternalProcessor(paymentMethodData, payment.amount);

      if (processorResult.success) {
        if (payment.isEscrow) {
          await this.escrowService.createEscrow(payment.id, payment.sellerAmount);
        }

        await this.updatePaymentStatus(paymentId, PaymentStatus.COMPLETED, {
          processorTransactionId: processorResult.transactionId,
          processorName: processorResult.processor,
          completedAt: new Date(),
        });

        this.logger.log(`✅ SECURE payment ${paymentId} completed successfully`);
      } else {
        await this.updatePaymentStatus(paymentId, PaymentStatus.FAILED, {
          failureReason: processorResult.error,
        });

        this.logger.error(`❌ SECURE payment ${paymentId} failed: ${processorResult.error}`);
      }

    } catch (error) {
      await this.updatePaymentStatus(paymentId, PaymentStatus.FAILED, {
        failureReason: error.message,
      });

      this.logger.error(`❌ SECURE payment processing error for ${paymentId}:`, error);
    }
  }

  /**
   * Crear un nuevo pago
   */
  async createPayment(createPaymentDto: CreatePaymentDto, buyerReference: string): Promise<Payment> {
    const { transactionReference, currency, paymentMethodId, sellerReference } = createPaymentDto;
    // ❌ ELIMINADO: amount ya no viene del DTO

    this.logger.warn(`⚠️  Using LEGACY payment method - this bypasses price validation`);
    this.logger.log(`Creating payment for transaction: ${transactionReference}`);

    // ✅ SEGURIDAD: Consultar precio real desde transaction service
    const realAmount = await this.getRealTransactionAmount(transactionReference);

    // Validar método de pago
    const paymentMethod = await this.validatePaymentMethod(paymentMethodId, buyerReference);

    // Calcular comisiones con precio REAL
    const platformFee = realAmount * this.PLATFORM_FEE_PERCENTAGE;
    const sellerAmount = realAmount - platformFee;

    // Generar hash único
    const paymentHash = crypto.randomBytes(16).toString('hex');

    // Crear pago con precio VALIDADO
    const payment = this.paymentRepository.create({
      transactionReference,
      buyerReference,
      sellerReference,
      amount: realAmount, // ✅ Precio real, no del frontend
      platformFee,
      sellerAmount,
      currency: currency || 'USD',
      type: PaymentType.PURCHASE,
      status: PaymentStatus.PENDING,
      encryptedPaymentMethod: paymentMethod.encryptedData,
      paymentMethodHash: paymentMethod.dataHash,
      paymentHash,
      isEscrow: true,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      auditLog: [{
        timestamp: new Date(),
        action: 'CREATED_LEGACY',
        status: PaymentStatus.PENDING,
      }],
    });

    const savedPayment = await this.paymentRepository.save(payment);
    await this.processPayment(savedPayment.id);

    return savedPayment;
  }

  private async getRealTransactionAmount(transactionReference: string): Promise<number> {
    try {
      const response = await firstValueFrom(
        this.httpService.get(`${process.env.TRANSACTION_SERVICE_URL || 'http://localhost:3005'}/transactions/internal/${transactionReference}`, {
          timeout: 10000,
          headers: {
            'x-internal-token': process.env.INTERNAL_API_TOKEN || 'internal-payment-service',
          }
        })
      );

      const transaction = response.data;
      if (!transaction || !transaction.totalAmount) {
        throw new Error('Invalid transaction data');
      }

      const realAmount = PaymentValidationHelper.convertPriceSafely(transaction.totalAmount);
      this.logger.log(`✅ Real transaction amount: $${realAmount}`);

      return realAmount;
    } catch (error) {
      this.logger.error(`❌ Failed to get real transaction amount: ${error.message}`);
      throw new BadRequestException(`Could not validate transaction amount: ${error.message}`);
    }
  }

  /**
   * Agregar método de pago
   */
  async addPaymentMethod(paymentMethodDto: PaymentMethodDto, userReference: string): Promise<PaymentMethod> {
    this.logger.log(`Adding payment method for user: ${userReference}`);

    // Validar y normalizar datos
    const normalizedData = this.normalizePaymentMethodData(paymentMethodDto);

    // Crear hash para detectar duplicados
    const dataHash = this.encryptionService.hashPaymentMethod(normalizedData);

    // Verificar si ya existe
    const existing = await this.paymentMethodRepository.findOne({
      where: { userReference, dataHash },
    });

    if (existing) {
      throw new BadRequestException('Payment method already exists');
    }

    // Encriptar datos
    const encryptedData = this.encryptionService.encryptPaymentMethod(normalizedData);

    // Crear tokens para mostrar
    const displayTokens = this.encryptionService.tokenizeForDisplay(normalizedData);

    // SOLUCIÓN: Crear el objeto con create()
    const paymentMethod = this.paymentMethodRepository.create({
      userReference,
      type: normalizedData.type as any,
      encryptedData,
      dataHash,
      ...displayTokens,
      isActive: true,
    });

    // SOLUCIÓN: Guardar y forzar el tipo correcto
    const savedMethod = await this.paymentMethodRepository.save(paymentMethod) as unknown as PaymentMethod;

    this.logger.log(`Payment method added: ${savedMethod.id}`);
    return savedMethod;
  }

  /**
   * Obtener métodos de pago del usuario
   */
  async getUserPaymentMethods(userReference: string): Promise<PaymentMethod[]> {
    return this.paymentMethodRepository.find({
      where: { userReference, isActive: true },
      select: [
        'id',
        'type',
        'lastFourDigits',
        'cardBrand',
        'expiryMonth',
        'expiryYear',
        'isDefault',
        'isVerified',
        'lastUsedAt',
        'createdAt',
      ],
      order: { isDefault: 'DESC', lastUsedAt: 'DESC' },
    });
  }

  /**
   * Obtener historial de pagos
   */
  async getUserPayments(userReference: string, type?: PaymentType): Promise<Payment[]> {
    const where: any = {
      buyerReference: userReference,
    };

    if (type) {
      where.type = type;
    }

    return this.paymentRepository.find({
      where,
      select: [
        'id',
        'transactionReference',
        'amount',
        'platformFee',
        'currency',
        'type',
        'status',
        'paymentHash',
        'completedAt',
        'createdAt',
      ],
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Liberar fondos del escrow (cuando se confirma la transacción)
   */
  async releaseEscrow(paymentId: string, sellerReference: string): Promise<void> {
    const payment = await this.paymentRepository.findOne({ where: { id: paymentId } });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    if (payment.sellerReference !== sellerReference) {
      throw new BadRequestException('Not authorized to release escrow');
    }

    if (!payment.isEscrow || !payment.isCompleted) {
      throw new BadRequestException('Payment is not in escrow or not completed');
    }

    await this.escrowService.releaseEscrow(paymentId);

    await this.updatePaymentStatus(paymentId, payment.status, {});

    this.logger.log(`Escrow released for payment: ${paymentId}`);
  }

  // Métodos privados

  private async validatePaymentMethod(paymentMethodId: string, userReference: string): Promise<PaymentMethod> {
    const paymentMethod = await this.paymentMethodRepository.findOne({
      where: { id: paymentMethodId, userReference, isActive: true },
    });

    if (!paymentMethod) {
      throw new NotFoundException('Payment method not found');
    }

    // Actualizar último uso
    await this.paymentMethodRepository.update(paymentMethodId, {
      lastUsedAt: new Date(),
    });

    return paymentMethod;
  }

  private async updatePaymentStatus(
    paymentId: string,
    status: PaymentStatus,
    updates: Partial<Payment> = {}
  ): Promise<void> {
    const auditEntry = {
      timestamp: new Date(),
      action: status.toUpperCase(),
      status,
      note: updates.failureReason || updates['note'],
    };

    await this.paymentRepository
      .createQueryBuilder()
      .update(Payment)
      .set({
        status,
        ...updates,
        auditLog: () => `auditLog || '[${JSON.stringify(auditEntry)}]'::jsonb`,
      })
      .where('id = :id', { id: paymentId })
      .execute();
  }

  private normalizePaymentMethodData(dto: PaymentMethodDto): any {
    // Normalizar y validar datos del método de pago
    const normalized = { ...dto };

    if (dto.cardNumber) {
      normalized.cardNumber = dto.cardNumber.replace(/\s/g, '');
    }

    return normalized;
  }

  private async simulateExternalProcessor(paymentData: any, amount: number): Promise<any> {
    // Simulación de procesador externo
    // En producción, aquí iría la integración real
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Simular éxito/fallo (95% éxito)
    const success = Math.random() > 0.05;

    if (success) {
      return {
        success: true,
        transactionId: `tx_${crypto.randomBytes(8).toString('hex')}`,
        processor: 'simulation_processor',
      };
    } else {
      return {
        success: false,
        error: 'Insufficient funds',
      };
    }
  }

  /**
   * Obtener detalles de un pago específico
   */
  async getPaymentDetails(paymentId: string, userReference: string): Promise<any> {
    const payment = await this.paymentRepository.findOne({
      where: [
        { id: paymentId, buyerReference: userReference },
        { id: paymentId, sellerReference: userReference }
      ],
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    // Devolver solo información no sensible
    return {
      id: payment.id,
      transactionReference: payment.transactionReference,
      amount: payment.amount,
      platformFee: payment.platformFee,
      sellerAmount: payment.sellerAmount,
      currency: payment.currency,
      type: payment.type,
      status: payment.status,
      isEscrow: payment.isEscrow,
      completedAt: payment.completedAt,
      createdAt: payment.createdAt,
      auditLog: payment.auditLog,
      // Determinar si el usuario es comprador o vendedor
      userRole: payment.buyerReference === userReference ? 'buyer' : 'seller',
    };
  }

  /**
   * Solicitar reembolso
   */
  async requestRefund(paymentId: string, userReference: string): Promise<Payment> {
    const payment = await this.paymentRepository.findOne({
      where: { id: paymentId, buyerReference: userReference },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    if (!payment.canBeRefunded) {
      throw new BadRequestException('Payment cannot be refunded');
    }

    // Crear solicitud de reembolso
    const refundPayment = this.paymentRepository.create({
      transactionReference: payment.transactionReference,
      buyerReference: payment.sellerReference, // Invertir roles
      sellerReference: payment.buyerReference,
      amount: payment.sellerAmount,
      currency: payment.currency,
      type: PaymentType.REFUND,
      status: PaymentStatus.PENDING,
      encryptedPaymentMethod: payment.encryptedPaymentMethod,
      paymentMethodHash: payment.paymentMethodHash,
      paymentHash: crypto.randomBytes(16).toString('hex'),
      auditLog: [{
        timestamp: new Date(),
        action: 'REFUND_REQUESTED',
        status: PaymentStatus.PENDING,
      }],
    });

    const savedRefund = await this.paymentRepository.save(refundPayment);

    this.logger.log(`Refund requested for payment: ${paymentId}`);
    return savedRefund;
  }

  /**
   * Procesar pago interno (para comunicación entre microservicios)
   */
  async processInternalPayment(paymentData: any): Promise<any> {
    const { transactionReference, sellerReference, amount, currency, buyerReference } = paymentData;

    this.logger.log(`Processing internal payment for transaction: ${transactionReference}`);

    // Para pagos internos, crear un método de pago temporal
    const temporaryPaymentMethod = this.paymentMethodRepository.create({
      userReference: buyerReference,
      type: 'credit_card' as any,
      encryptedData: this.encryptionService.encryptPaymentMethod({
        type: 'credit_card',
        cardNumber: '4242424242424242', // Tarjeta de prueba
        expiryMonth: 12,
        expiryYear: 2025,
        cvv: '123',
      }),
      dataHash: 'internal_payment_method',
      lastFourDigits: '4242',
      cardBrand: 'visa',
      isActive: true,
    });

    // No guardar en DB, solo usar para procesamiento
    const createPaymentDto = {
      transactionReference,
      sellerReference,
      amount,
      currency: currency || 'USD',
      paymentMethodId: 'internal', // Identificador especial
    };

    // Usar el método de pago temporal directamente
    return this.createInternalPayment(createPaymentDto, buyerReference, temporaryPaymentMethod);
  }

  /**
   * Crear pago interno (método auxiliar)
   */
  private async createInternalPayment(
    createPaymentDto: any,
    buyerReference: string,
    paymentMethod: PaymentMethod
  ): Promise<Payment> {
    const { transactionReference, amount, currency, sellerReference } = createPaymentDto;

    // Calcular comisiones
    const platformFee = amount * this.PLATFORM_FEE_PERCENTAGE;
    const sellerAmount = amount - platformFee;

    // Generar hash único
    const paymentHash = crypto.randomBytes(16).toString('hex');

    // Crear pago
    const payment = this.paymentRepository.create({
      transactionReference,
      buyerReference,
      sellerReference,
      amount,
      platformFee,
      sellerAmount,
      currency: currency || 'USD',
      type: PaymentType.PURCHASE,
      status: PaymentStatus.PENDING,
      encryptedPaymentMethod: paymentMethod.encryptedData,
      paymentMethodHash: paymentMethod.dataHash,
      paymentHash,
      isEscrow: true,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30 minutos
      auditLog: [{
        timestamp: new Date(),
        action: 'CREATED_INTERNAL',
        status: PaymentStatus.PENDING,
      }],
    });

    const savedPayment = await this.paymentRepository.save(payment);

    // Procesar pago automáticamente para pagos internos
    await this.processPayment(savedPayment.id);

    return savedPayment;
  }

  /**
   * Obtener estado de un pago (para comunicación interna)
   */
  async getPaymentStatus(paymentId: string): Promise<any> {
    const payment = await this.paymentRepository.findOne({
      where: { id: paymentId },
      select: ['id', 'status', 'completedAt', 'failureReason', 'amount', 'currency'],
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    return {
      id: payment.id,
      status: payment.status,
      completedAt: payment.completedAt,
      failureReason: payment.failureReason,
      amount: payment.amount,
      currency: payment.currency,
      isCompleted: payment.isCompleted,
    };
  }

  /**
   * Manejar webhooks de procesadores externos
   */
  async handleWebhook(processor: string, webhookData: any): Promise<any> {
    this.logger.log(`Processing webhook from ${processor}`);

    try {
      switch (processor) {
        case 'stripe':
          return this.handleStripeWebhook(webhookData);
        case 'paypal':
          return this.handlePayPalWebhook(webhookData);
        default:
          this.logger.warn(`Unknown processor: ${processor}`);
          return { received: true, processor };
      }
    } catch (error) {
      this.logger.error(`Webhook processing error for ${processor}:`, error);
      throw new BadRequestException(`Failed to process webhook: ${error.message}`);
    }
  }

  /**
   * Manejar webhook de Stripe
   */
  private async handleStripeWebhook(data: any): Promise<any> {
    this.logger.log('Processing Stripe webhook:', data.type);

    // En desarrollo, simplemente logear
    if (process.env.NODE_ENV === 'development') {
      return {
        received: true,
        processor: 'stripe',
        eventType: data.type,
        message: 'Webhook processed in development mode'
      };
    }

    // En producción, aquí iría la lógica real de Stripe webhooks
    switch (data.type) {
      case 'payment_intent.succeeded':
        // Actualizar estado del pago
        break;
      case 'payment_intent.payment_failed':
        // Manejar fallo del pago
        break;
      default:
        this.logger.log(`Unhandled Stripe event: ${data.type}`);
    }

    return { received: true, processor: 'stripe' };
  }

  /**
   * Manejar webhook de PayPal
   */
  private async handlePayPalWebhook(data: any): Promise<any> {
    this.logger.log('Processing PayPal webhook:', data.event_type);

    // Implementar lógica específica de PayPal
    return {
      received: true,
      processor: 'paypal',
      eventType: data.event_type,
      message: 'PayPal webhook processed'
    };
  }

}