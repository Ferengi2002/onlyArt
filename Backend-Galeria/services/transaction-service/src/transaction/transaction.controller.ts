import { Controller, Get, Post, Body, Patch, Param, UseGuards, Req, Headers, Logger, UnauthorizedException } from '@nestjs/common';
import { TransactionService } from './transaction.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('transactions')
export class TransactionController {
  private readonly logger = new Logger(TransactionController.name);

  constructor(private readonly transactionService: TransactionService) {}

  // ==========================================
  // 🔒 ENDPOINTS PARA USUARIOS AUTENTICADOS
  // ==========================================

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(@Body() createTransactionDto: CreateTransactionDto, @Req() req: any) {
    const authToken = req.headers.authorization?.replace('Bearer ', '');
    return this.transactionService.create(createTransactionDto, req.user.id, authToken);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async findMyTransactions(@Req() req: any) {
    return this.transactionService.findMyTransactions(req.user.id);
  }

  @Get('sales')
  @UseGuards(JwtAuthGuard)
  async findMySales(@Req() req: any) {
    return this.transactionService.findMySales(req.user.id);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async findOne(@Param('id') id: string, @Req() req: any) {
    return this.transactionService.findOne(id, req.user.id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  async update(@Param('id') id: string, @Body() updateTransactionDto: UpdateTransactionDto, @Req() req: any) {
    return this.transactionService.update(id, updateTransactionDto, req.user.id);
  }

  @Patch(':id/confirm')
  @UseGuards(JwtAuthGuard)
  async confirm(@Param('id') id: string, @Req() req: any) {
    return this.transactionService.confirm(id, req.user.id);
  }

  @Patch(':id/cancel')
  @UseGuards(JwtAuthGuard)
  async cancel(@Param('id') id: string, @Req() req: any) {
    return this.transactionService.cancel(id, req.user.id);
  }

  // ==========================================
  // 🔧 ENDPOINTS INTERNOS (SIN AUTENTICACIÓN DE USUARIO)
  // ==========================================

  /**
   * ✅ Verificar token interno en todos los endpoints internos
   */
  private validateInternalToken(headers: any): boolean {
    const internalToken = headers['x-internal-token'];
    const expectedToken = process.env.INTERNAL_API_TOKEN || 'internal-artwork-service';
    
    if (!internalToken || internalToken !== expectedToken) {
      this.logger.error(`🚨 Invalid internal token received: ${internalToken}`);
      return false;
    }
    
    return true;
  }

  /**
   * ✅ ENDPOINT INTERNO: Obtener transacción por ID
   */
  @Get('internal/:id')
  async getTransactionInternal(@Param('id') id: string, @Headers() headers: any) {
    if (!this.validateInternalToken(headers)) {
      throw new UnauthorizedException('Invalid internal token');
    }

    this.logger.log(`🔧 Internal request: Getting transaction ${id}`);
    const transaction = await this.transactionService.findOneInternal(id);
    
    return {
      id: transaction.id,
      totalAmount: transaction.totalAmount,
      buyerReference: transaction.buyerReference,
      sellerReference: transaction.sellerReference,
      status: transaction.status,
      createdAt: transaction.createdAt,
      items: transaction.items
    };
  }

  /**
   * ✅ ENDPOINT INTERNO: Verificar si un usuario compró un artwork específico
   */
  @Get('internal/verify-purchase/:artworkId/:userReference')
  async verifyPurchase(
    @Param('artworkId') artworkId: string, 
    @Param('userReference') userReference: string,
    @Headers() headers: any
  ) {
    if (!this.validateInternalToken(headers)) {
      throw new UnauthorizedException('Invalid internal token');
    }

    this.logger.log(`🔧 Internal request: Verifying purchase of ${artworkId} by ${userReference}`);
    
    const hasPurchased = await this.transactionService.verifyUserPurchase(artworkId, userReference);
    
    return {
      artworkId,
      userReference,
      hasPurchased,
      verified: true,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * ✅ ENDPOINT INTERNO: Obtener artworks comprados por un usuario
   */
  @Get('internal/purchases/:userReference')
  async getUserPurchases(
    @Param('userReference') userReference: string,
    @Headers() headers: any
  ) {
    if (!this.validateInternalToken(headers)) {
      throw new UnauthorizedException('Invalid internal token');
    }

    this.logger.log(`🔧 Internal request: Getting purchases for user ${userReference}`);
    
    const purchases = await this.transactionService.getUserPurchases(userReference);
    
    return {
      userReference,
      purchases,
      total: purchases.length,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * ✅ ENDPOINT INTERNO: Obtener estadísticas de ventas por autor
   */
  @Get('internal/sales/:sellerReference/stats')
  async getSellerStats(
    @Param('sellerReference') sellerReference: string,
    @Headers() headers: any
  ) {
    if (!this.validateInternalToken(headers)) {
      throw new UnauthorizedException('Invalid internal token');
    }

    this.logger.log(`🔧 Internal request: Getting sales stats for seller ${sellerReference}`);
    
    const stats = await this.transactionService.getSellerStats(sellerReference);
    
    return {
      sellerReference,
      stats,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * ✅ ENDPOINT INTERNO: Marcar transacción como pagada (desde Payment Service)
   */
  @Patch('internal/:id/mark-paid')
  async markTransactionAsPaid(
    @Param('id') transactionId: string,
    @Body() paymentData: any,
    @Headers() headers: any
  ) {
    if (!this.validateInternalToken(headers)) {
      throw new UnauthorizedException('Invalid internal token');
    }

    this.logger.log(`🔧 Internal request: Marking transaction ${transactionId} as paid`);
    
    const updatedTransaction = await this.transactionService.markAsPaid(transactionId, paymentData);
    
    return {
      transactionId,
      status: updatedTransaction.status,
      success: true,
      timestamp: new Date().toISOString()
    };
  }
}