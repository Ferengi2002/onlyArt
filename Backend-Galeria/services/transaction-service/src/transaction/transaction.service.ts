import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Transaction, TransactionStatus } from './entities/transaction.entity';
import { TransactionItem } from './entities/transaction-item.entity';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { ArtworkService } from '../artwork/artwork.service';
import * as crypto from 'crypto';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class TransactionService {
  private readonly logger = new Logger(TransactionService.name);
  private readonly paymentServiceUrl = process.env.PAYMENT_SERVICE_URL || 'http://localhost:3006';

  constructor(
    @InjectRepository(Transaction)
    private readonly transactionRepository: Repository<Transaction>,
    @InjectRepository(TransactionItem)
    private readonly transactionItemRepository: Repository<TransactionItem>,
    private readonly artworkService: ArtworkService,
    private readonly httpService: HttpService,
  ) { }

  async create(createTransactionDto: CreateTransactionDto, buyerReference: string, authToken?: string): Promise<Transaction> {
    const { artworkIds, paymentMethodId, paymentMethod } = createTransactionDto;

    if (!artworkIds || artworkIds.length === 0) {
      throw new BadRequestException('At least one artwork is required');
    }

    // ✅ VALIDAR que tenemos un método de pago
    if (!paymentMethodId && !paymentMethod) {
      throw new BadRequestException('Payment method is required');
    }

    this.logger.log(`Creating SECURE transaction for buyer: ${buyerReference} with ${artworkIds.length} artworks`);

    // ✅ SEGURIDAD: Obtener precios REALES desde la base de datos
    const artworks = await this.artworkService.getMultipleArtworks(artworkIds);

    // ✅ VALIDACIÓN: Verificar que todos los artworks son del mismo vendedor
    const uniqueSellers = [...new Set(artworks.map(a => a.authorReference))];
    if (uniqueSellers.length > 1) {
      throw new BadRequestException('All artworks must be from the same seller');
    }

    const sellerReference = uniqueSellers[0];

    // ✅ VALIDACIÓN: No puede comprar su propia obra
    if (buyerReference === sellerReference) {
      throw new BadRequestException('Cannot buy your own artwork');
    }

    // ✅ SEGURIDAD: Calcular precio REAL desde los datos de la DB
    const totalAmount = artworks.reduce((sum, artwork) => {
      this.logger.log(`Adding artwork ${artwork.id}: $${artwork.price}`);
      return sum + artwork.price;
    }, 0);

    this.logger.log(`✅ REAL total amount calculated: $${totalAmount}`);

    const transactionHash = crypto.randomBytes(16).toString('hex');

    // Crear transacción con valores SEGUROS
    const transaction = this.transactionRepository.create({
      buyerReference,
      sellerReference,
      totalAmount, // ✅ Calculado desde la DB, no desde el frontend
      paymentMethod: paymentMethod || 'user_payment_method', // ✅ Usar paymentMethod como fallback
      transactionHash,
    });

    const savedTransaction = await this.transactionRepository.save(transaction);

    // Crear items con precios REALES
    for (const artwork of artworks) {
      const item = this.transactionItemRepository.create({
        transactionId: savedTransaction.id,
        artworkId: artwork.id,
        artworkTitle: artwork.title,
        price: artwork.price, // ✅ Precio real desde la DB
        quantity: 1,
      });
      await this.transactionItemRepository.save(item);
    }

    this.logger.log(`✅ SECURE transaction created: ${savedTransaction.id} for $${totalAmount}`);

    // ✅ Crear pago con valores seguros y método de pago real
    try {
      await this.createSecurePaymentForTransaction(
        savedTransaction,
        buyerReference,
        authToken,
        paymentMethodId // ✅ PASAR el ID del método de pago real
      );
    } catch (error) {
      this.logger.error(`Failed to create payment for transaction ${savedTransaction.id}:`, error.message);
      await this.updateTransactionStatus(savedTransaction.id, TransactionStatus.FAILED);
      throw new BadRequestException(`Payment creation failed: ${error.message}`);
    }

    return savedTransaction;
  }

  /**
   * ✅ NUEVO: Crear pago seguro con validaciones del backend
   */
  private async createSecurePaymentForTransaction(
    transaction: Transaction,
    buyerReference: string,
    authToken?: string,
    paymentMethodId?: string // ✅ NUEVO PARÁMETRO
  ): Promise<void> {
    try {
      this.logger.log(`🔒 Creating SECURE payment for transaction: ${transaction.id}`);

      // ✅ VALIDACIÓN: Re-verificar el precio antes del pago
      const items = await this.transactionItemRepository.find({
        where: { transactionId: transaction.id }
      });

      if (items.length === 0) {
        throw new Error('No items found for transaction');
      }

      // ✅ SEGURIDAD: Validar que el precio de la transacción coincide con los items
      const calculatedTotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);

      if (Math.abs(calculatedTotal - parseFloat(transaction.totalAmount.toString())) > 0.01) {
        this.logger.error(`❌ SECURITY ALERT: Price mismatch! Calculated: ${calculatedTotal}, Transaction: ${transaction.totalAmount}`);
        throw new Error(`Security validation failed: Price mismatch`);
      }

      this.logger.log(`✅ Price validation passed: $${calculatedTotal}`);

      // Construir headers con autenticación
      const headers: any = {
        'Content-Type': 'application/json',
      };

      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
        this.logger.log(`🔑 Using auth token for secure payment creation`);
      } else {
        headers['x-internal-token'] = process.env.INTERNAL_API_TOKEN || 'internal-transaction-service';
        headers['x-user-id'] = buyerReference;
        this.logger.log(`🔧 Using internal authentication`);
      }

      // ✅ CORREGIDO: Usar endpoint interno seguro con método de pago real
      const securePaymentData = {
        transactionReference: transaction.id,
        sellerReference: transaction.sellerReference,
        buyerReference: buyerReference,
        artworkIds: items.map(item => item.artworkId),
        paymentMethodId: paymentMethodId, // ✅ INCLUIR el ID del método de pago real
        // ❌ NO enviamos amount - el payment service lo calculará
      };

      this.logger.log(`💳 Sending SECURE payment data:`, {
        transactionReference: securePaymentData.transactionReference,
        sellerReference: securePaymentData.sellerReference,
        buyerReference: securePaymentData.buyerReference,
        artworkCount: securePaymentData.artworkIds.length,
        hasPaymentMethod: !!securePaymentData.paymentMethodId,
      });

      const paymentResponse = await firstValueFrom(
        this.httpService.post(`${this.paymentServiceUrl}/payments/internal/secure`, securePaymentData, {
          headers,
          timeout: 30000,
        })
      );

      this.logger.log(`✅ SECURE payment created: ${paymentResponse.data.id}`);
      this.startPaymentStatusPolling(transaction.id, paymentResponse.data.id);

    } catch (error) {
      this.logger.error(`❌ Failed to create SECURE payment for transaction ${transaction.id}:`, error.message);
      throw error;
    }
  }

  private startPaymentStatusPolling(transactionId: string, paymentId: string): void {
    const maxAttempts = 30;
    let attempts = 0;

    const checkPaymentStatus = async () => {
      try {
        attempts++;
        this.logger.log(`🔍 Checking payment status (attempt ${attempts}/${maxAttempts}): ${paymentId}`);

        const statusUrl = `${this.paymentServiceUrl}/payments/internal/${paymentId}/status`;

        const statusResponse = await firstValueFrom(
          this.httpService.get(statusUrl, {
            timeout: 10000,
          })
        );

        const paymentStatus = statusResponse.data.status;
        this.logger.log(`📊 Payment status: ${paymentStatus}`);

        if (paymentStatus === 'completed') {
          await this.updateTransactionStatus(transactionId, TransactionStatus.CONFIRMED);

          // ✅ NUEVO: Marcar artworks como vendidos cuando se confirma el pago
          await this.markTransactionArtworksAsSold(transactionId);

          this.logger.log(`✅ Transaction ${transactionId} confirmed after payment completion`);
          return;
        } else if (paymentStatus === 'failed' || paymentStatus === 'cancelled') {
          await this.updateTransactionStatus(transactionId, TransactionStatus.FAILED);
          this.logger.log(`❌ Transaction ${transactionId} failed due to payment failure`);
          return;
        } else if (attempts >= maxAttempts) {
          await this.updateTransactionStatus(transactionId, TransactionStatus.FAILED);
          this.logger.log(`⏰ Transaction ${transactionId} failed due to timeout`);
          return;
        }

        setTimeout(checkPaymentStatus, 10000);

      } catch (error) {
        this.logger.error(`Error checking payment status:`, error.message);

        if (attempts >= maxAttempts) {
          await this.updateTransactionStatus(transactionId, TransactionStatus.FAILED);
        } else {
          setTimeout(checkPaymentStatus, 10000);
        }
      }
    };

    setTimeout(checkPaymentStatus, 5000);
  }

  private async updateTransactionStatus(transactionId: string, status: TransactionStatus): Promise<void> {
    try {
      await this.transactionRepository.update(transactionId, {
        status,
        updatedAt: new Date()
      });
      this.logger.log(`📝 Transaction ${transactionId} status updated to: ${status}`);
    } catch (error) {
      this.logger.error(`Failed to update transaction status:`, error.message);
    }
  }

  /**
   * ✅ NUEVO: Marcar artworks como vendidos cuando se confirma una transacción
   */
  private async markTransactionArtworksAsSold(transactionId: string): Promise<void> {
    try {
      this.logger.log(`🎯 Marking artworks as sold for transaction: ${transactionId}`);

      // Obtener los items de la transacción
      const transactionItems = await this.transactionItemRepository.find({
        where: { transactionId },
      });

      if (transactionItems.length === 0) {
        this.logger.warn(`⚠️ No items found for transaction ${transactionId}`);
        return;
      }

      // Extraer los IDs de los artworks
      const artworkIds = transactionItems.map(item => item.artworkId);

      this.logger.log(`📦 Found ${artworkIds.length} artworks to mark as sold: ${artworkIds.join(', ')}`);

      // Llamar al artwork service para marcar como vendidos
      await this.artworkService.markArtworksAsSold(artworkIds);

      this.logger.log(`✅ Successfully processed artwork sales for transaction ${transactionId}`);

    } catch (error) {
      this.logger.error(`❌ Failed to mark artworks as sold for transaction ${transactionId}:`, error.message);

      // Este es un error crítico pero no debe fallar toda la transacción
      // El pago ya se procesó correctamente
      this.logger.error(`🚨 CRITICAL ERROR: Transaction ${transactionId} is paid but artworks not marked as sold!`);

      // En producción, esto debería activar una alerta para corrección manual
    }
  }

  // ... resto de métodos igual que antes (findMyTransactions, findMySales, etc.)

  async findMyTransactions(userReference: string): Promise<Transaction[]> {
    return this.transactionRepository.find({
      where: { buyerReference: userReference },
      relations: ['items'],
      order: { createdAt: 'DESC' },
    });
  }

  async findMySales(userReference: string): Promise<Transaction[]> {
    return this.transactionRepository.find({
      where: { sellerReference: userReference },
      relations: ['items'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string, userReference: string): Promise<Transaction> {
    const transaction = await this.transactionRepository.findOne({
      where: { id },
      relations: ['items'],
    });

    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    if (transaction.buyerReference !== userReference && transaction.sellerReference !== userReference) {
      throw new NotFoundException('Transaction not found');
    }

    return transaction;
  }

  async update(id: string, updateTransactionDto: UpdateTransactionDto, userReference: string): Promise<Transaction> {
    const transaction = await this.findOne(id, userReference);

    // Capturar el estado anterior para verificar si estamos confirmando
    const previousStatus = transaction.status;

    Object.assign(transaction, updateTransactionDto);
    const updatedTransaction = await this.transactionRepository.save(transaction);

    this.logger.log(`Transaction updated: ${id} -> ${updateTransactionDto.status}`);

    // ✅ IMPORTANTE: Si el estado cambió a CONFIRMED, marcar artworks como vendidos
    if (previousStatus !== TransactionStatus.CONFIRMED &&
      updateTransactionDto.status === TransactionStatus.CONFIRMED) {

      this.logger.log(`🎯 Transaction ${id} status changed to CONFIRMED, marking artworks as sold`);
      await this.markTransactionArtworksAsSold(id);
    }

    return updatedTransaction;
  }

  async confirm(id: string, userReference: string): Promise<Transaction> {
    // Actualizar el estado de la transacción
    const updatedTransaction = await this.update(id, { status: TransactionStatus.CONFIRMED }, userReference);

    // ✅ IMPORTANTE: También marcar artworks como vendidos cuando se confirma manualmente
    await this.markTransactionArtworksAsSold(id);

    this.logger.log(`✅ Transaction ${id} confirmed manually by user ${userReference}`);
    return updatedTransaction;
  }

  async cancel(id: string, userReference: string): Promise<Transaction> {
    return this.update(id, { status: TransactionStatus.CANCELLED }, userReference);
  }

  async findOneInternal(id: string): Promise<Transaction> {
    const transaction = await this.transactionRepository.findOne({ where: { id } });
    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }
    return transaction;
  }

  /**
   * ✅ NUEVO: Verificar si un usuario compró un artwork específico
   */
  async verifyUserPurchase(artworkId: string, userReference: string): Promise<boolean> {
    try {
      this.logger.log(`🔍 Verifying if user ${userReference} purchased artwork ${artworkId}`);

      // Buscar transacciones confirmadas donde el usuario es comprador y tiene el artwork
      const purchaseTransaction = await this.transactionRepository.findOne({
        where: {
          buyerReference: userReference,
          status: TransactionStatus.CONFIRMED,
        },
        relations: ['items'],
      });

      if (!purchaseTransaction) {
        this.logger.log(`❌ No confirmed transactions found for user ${userReference}`);
        return false;
      }

      // Verificar si algún item de la transacción corresponde al artwork
      const hasArtwork = purchaseTransaction.items?.some(item => item.artworkId === artworkId);

      if (hasArtwork) {
        this.logger.log(`✅ User ${userReference} has purchased artwork ${artworkId}`);
        return true;
      } else {
        this.logger.log(`❌ User ${userReference} has not purchased artwork ${artworkId}`);
        return false;
      }

    } catch (error) {
      this.logger.error(`Error verifying purchase: ${error.message}`);
      return false;
    }
  }

  /**
   * ✅ NUEVO: Obtener todos los artworks comprados por un usuario
   */
  async getUserPurchases(userReference: string): Promise<any[]> {
    try {
      this.logger.log(`🛒 Getting purchases for user: ${userReference}`);

      const purchases = await this.transactionRepository.find({
        where: {
          buyerReference: userReference,
          status: TransactionStatus.CONFIRMED,
        },
        relations: ['items'],
        order: { createdAt: 'DESC' },
      });

      if (!purchases || purchases.length === 0) {
        this.logger.log(`📭 No purchases found for user ${userReference}`);
        return [];
      }

      // Mapear los resultados para incluir información útil
      const purchaseData = purchases.map(transaction => ({
        transactionId: transaction.id,
        purchaseDate: transaction.createdAt,
        totalAmount: transaction.totalAmount,
        artworks: transaction.items?.map(item => ({
          artworkId: item.artworkId,
          title: item.artworkTitle,
          price: item.price,
        })) || [],
      }));

      this.logger.log(`✅ Found ${purchaseData.length} purchases for user ${userReference}`);
      return purchaseData;

    } catch (error) {
      this.logger.error(`Error getting user purchases: ${error.message}`);
      return [];
    }
  }

  /**
 * ✅ NUEVO: Obtener estadísticas de ventas por vendedor
 */
  async getSellerStats(sellerReference: string): Promise<any> {
    try {
      this.logger.log(`📊 Getting sales stats for seller: ${sellerReference}`);

      const sales = await this.transactionRepository.find({
        where: {
          sellerReference,
          status: TransactionStatus.CONFIRMED,
        },
        relations: ['items'],
        order: { createdAt: 'DESC' },
      });

      const totalSales = sales.length;
      const totalRevenue = sales.reduce((sum, sale) => sum + Number(sale.totalAmount), 0);
      const totalArtworksSold = sales.reduce((sum, sale) => sum + (sale.items?.length || 0), 0);

      const stats = {
        totalSales,
        totalRevenue,
        totalArtworksSold,
        averageSaleAmount: totalSales > 0 ? totalRevenue / totalSales : 0,
        lastSaleDate: sales.length > 0 ? sales[0].createdAt : null,
        monthlySales: this.getMonthlySalesBreakdown(sales),
      };

      this.logger.log(`✅ Sales stats calculated for seller ${sellerReference}: ${JSON.stringify(stats)}`);
      return stats;

    } catch (error) {
      this.logger.error(`Error getting seller stats: ${error.message}`);
      throw error;
    }
  }

  /**
   * ✅ HELPER: Desglose de ventas por mes
   */
  private getMonthlySalesBreakdown(sales: Transaction[]): any[] {
    const monthlyData = new Map();

    sales.forEach(sale => {
      const month = sale.createdAt.toISOString().substring(0, 7); // YYYY-MM
      if (!monthlyData.has(month)) {
        monthlyData.set(month, { month, sales: 0, revenue: 0 });
      }
      const monthData = monthlyData.get(month);
      monthData.sales += 1;
      monthData.revenue += Number(sale.totalAmount);
    });

    return Array.from(monthlyData.values()).sort((a, b) => b.month.localeCompare(a.month));
  }

  /**
   * ✅ NUEVO: Marcar transacción como pagada
   */
  async markAsPaid(transactionId: string, paymentData: any): Promise<Transaction> {
    try {
      this.logger.log(`💳 Marking transaction ${transactionId} as paid`);

      const transaction = await this.transactionRepository.findOne({
        where: { id: transactionId },
        relations: ['items'],
      });

      if (!transaction) {
        throw new NotFoundException(`Transaction ${transactionId} not found`);
      }

      // Actualizar estado y datos de pago
      transaction.status = TransactionStatus.CONFIRMED;
      transaction.paymentReference = paymentData.paymentId;
      transaction.paidAt = new Date();

      const updatedTransaction = await this.transactionRepository.save(transaction);

      // Marcar artworks como vendidos
      await this.markTransactionArtworksAsSold(transactionId);

      this.logger.log(`✅ Transaction ${transactionId} marked as paid and confirmed`);
      return updatedTransaction;

    } catch (error) {
      this.logger.error(`Error marking transaction as paid: ${error.message}`);
      throw error;
    }
  }
}