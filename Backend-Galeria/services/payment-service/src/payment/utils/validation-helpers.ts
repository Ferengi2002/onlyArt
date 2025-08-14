import { BadRequestException, Logger } from '@nestjs/common';
import { ValidatedArtwork } from '../interfaces/artwork.interface';

export class PaymentValidationHelper {
  private static readonly logger = new Logger(PaymentValidationHelper.name);

  /**
   * ✅ Validar que el artwork es válido para compra
   */
  static validateArtworkForPurchase(artwork: ValidatedArtwork, expectedSeller: string): void {
    const errors: string[] = [];

    // Validar que está a la venta
    if (!artwork.isForSale) {
      errors.push(`Artwork "${artwork.title}" is not for sale`);
    }

    // Validar que está publicado
    if (artwork.status !== 'published') {
      errors.push(`Artwork "${artwork.title}" is not published (status: ${artwork.status})`);
    }

    // Validar vendedor
    if (artwork.authorReference !== expectedSeller) {
      errors.push(`Security violation: Seller mismatch for artwork "${artwork.title}"`);
      this.logger.error(`🚨 SECURITY ALERT: Expected seller ${expectedSeller}, got ${artwork.authorReference} for artwork ${artwork.id}`);
    }

    // Validar precio
    if (!artwork.price || artwork.price <= 0) {
      errors.push(`Invalid price for artwork "${artwork.title}": ${artwork.price}`);
    }

    if (errors.length > 0) {
      throw new BadRequestException(`Validation failed: ${errors.join('; ')}`);
    }
  }

  /**
   * ✅ Validar datos de pago interno
   */
  static validateInternalPaymentData(data: any): void {
    const errors: string[] = [];

    if (!data.transactionReference) {
      errors.push('Transaction reference is required');
    }

    if (!data.artworkIds || !Array.isArray(data.artworkIds) || data.artworkIds.length === 0) {
      errors.push('Artwork IDs are required for price validation');
    }

    if (!data.buyerReference) {
      errors.push('Buyer reference is required');
    }

    if (!data.sellerReference) {
      errors.push('Seller reference is required');
    }

    // Validar que no incluya campos inseguros
    const dangerousFields = ['amount', 'price', 'totalAmount', 'cost'];
    const foundDangerousFields = dangerousFields.filter(field => data[field] !== undefined);
    
    if (foundDangerousFields.length > 0) {
      this.logger.warn(`⚠️  Dangerous fields detected in payment data: ${foundDangerousFields.join(', ')}`);
      // No agregamos a errors porque solo loggeamos, el backend calculará el precio real
    }

    if (errors.length > 0) {
      throw new BadRequestException(`Payment validation failed: ${errors.join('; ')}`);
    }
  }

  /**
   * ✅ Validar coincidencia de precio calculado
   */
  static validatePriceMatch(calculatedPrice: number, transactionPrice: number, tolerance: number = 0.01): void {
    const difference = Math.abs(calculatedPrice - transactionPrice);
    
    if (difference > tolerance) {
      this.logger.error(`🚨 SECURITY ALERT: Price mismatch! Calculated: ${calculatedPrice}, Transaction: ${transactionPrice}, Difference: ${difference}`);
      throw new BadRequestException(`Security validation failed: Price mismatch detected`);
    }
  }

  /**
   * ✅ Sanitizar datos de artwork para logs
   */
  static sanitizeArtworkForLogging(artwork: ValidatedArtwork): any {
    return {
      id: artwork.id,
      title: artwork.title?.substring(0, 50) + (artwork.title?.length > 50 ? '...' : ''),
      price: artwork.price,
      isForSale: artwork.isForSale,
      status: artwork.status,
      // No incluir authorReference en logs públicos por privacidad
    };
  }

  /**
   * ✅ Convertir precio de forma segura
   */
  static convertPriceSafely(price: string | number): number {
    if (typeof price === 'number') {
      return price;
    }

    if (typeof price === 'string') {
      const parsed = parseFloat(price);
      if (isNaN(parsed)) {
        throw new BadRequestException(`Invalid price format: ${price}`);
      }
      return parsed;
    }

    throw new BadRequestException(`Invalid price type: ${typeof price}`);
  }
}