import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

export interface PaymentMethodData {
  type: string;
  cardNumber?: string;
  expiryMonth?: number;
  expiryYear?: number;
  cvv?: string;
  holderName?: string;
  billingAddress?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  bankAccount?: {
    routingNumber: string;
    accountNumber: string;
    bankName: string;
  };
  digitalWallet?: {
    walletType: string;
    accountId: string;
  };
}

@Injectable()
export class PaymentEncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly keyLength = 32;
  private readonly ivLength = 16;
  private readonly saltLength = 16; // ← NUEVO
  private readonly baseKey: Buffer;

  constructor(private readonly configService: ConfigService) {
    const encryptionKey = this.configService.get<string>('PAYMENT_ENCRYPTION_KEY');
    if (!encryptionKey || encryptionKey.length < 64) {
      throw new Error('PAYMENT_ENCRYPTION_KEY must be at least 64 characters long');
    }

    this.baseKey = Buffer.from(encryptionKey, 'utf8');
  }

  private deriveKey(salt: Buffer): Buffer {
    return crypto.scryptSync(this.baseKey, salt, this.keyLength);
  }

  /**
   * Encripta datos de método de pago con AES-256-GCM
   */
  encryptPaymentMethod(data: PaymentMethodData): string {
    const jsonData = JSON.stringify(data);

    // 🔐 Generar salt único para esta transacción
    const salt = crypto.randomBytes(this.saltLength);
    const key = this.deriveKey(salt);

    const iv = crypto.randomBytes(this.ivLength);
    const cipher = crypto.createCipheriv(this.algorithm, key, iv);
    cipher.setAAD(Buffer.from('anonymous-art-payment'));

    let encrypted = cipher.update(jsonData, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    // 🔒 Formato: salt:iv:authTag:encrypted
    return salt.toString('hex') + ':' +
      iv.toString('hex') + ':' +
      authTag.toString('hex') + ':' +
      encrypted;
  }


  /**
   * Desencripta datos de método de pago
   */
  decryptPaymentMethod(encryptedData: string): PaymentMethodData {
    try {
      // 🔓 Extraer: salt:iv:authTag:encrypted
      const [saltHex, ivHex, authTagHex, encrypted] = encryptedData.split(':');

      if (!saltHex || !ivHex || !authTagHex || !encrypted) {
        throw new Error('Invalid encrypted payment data format');
      }

      const salt = Buffer.from(saltHex, 'hex');
      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');

      // 🔐 Derivar la misma clave con el salt original
      const key = this.deriveKey(salt);

      const decipher = crypto.createDecipheriv(this.algorithm, key, iv);
      decipher.setAAD(Buffer.from('anonymous-art-payment'));
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return JSON.parse(decrypted);
    } catch (error) {
      throw new Error('Failed to decrypt payment method data: ' + error.message);
    }
  }
  /**
   * Crea hash de datos de pago para detectar duplicados
   */
  hashPaymentMethod(data: PaymentMethodData): string {
    // Normalizar datos para hash consistente
    const normalizedData = {
      type: data.type,
      cardNumber: data.cardNumber?.replace(/\s/g, ''),
      bankAccount: data.bankAccount?.accountNumber,
      digitalWallet: data.digitalWallet?.accountId,
    };

    const dataString = JSON.stringify(normalizedData);

    // 🔐 Hash seguro con salt derivado del contenido
    const contentSalt = crypto.createHash('sha256').update(dataString).digest();
    return crypto.createHash('sha256')
      .update(dataString + contentSalt.toString('hex'))
      .digest('hex');
  }

  /**
   * Tokeniza datos sensibles para mostrar al usuario
   */
  tokenizeForDisplay(data: PaymentMethodData): any {
    switch (data.type) {
      case 'credit_card':
      case 'debit_card':
        return {
          lastFourDigits: data.cardNumber?.slice(-4),
          cardBrand: this.detectCardBrand(data.cardNumber),
          expiryMonth: data.expiryMonth,
          expiryYear: data.expiryYear,
          // 🔒 Hash seguro del número completo para identificación
          cardHash: data.cardNumber ? crypto.createHash('sha256')
            .update(data.cardNumber + crypto.randomBytes(8).toString('hex'))
            .digest('hex').slice(0, 8) : undefined,
        };
      case 'bank_transfer':
        return {
          bankName: data.bankAccount?.bankName,
          lastFourDigits: data.bankAccount?.accountNumber?.slice(-4),
          accountHash: data.bankAccount?.accountNumber ? crypto.createHash('sha256')
            .update(data.bankAccount.accountNumber + crypto.randomBytes(8).toString('hex'))
            .digest('hex').slice(0, 8) : undefined,
        };
      case 'digital_wallet':
        return {
          walletType: data.digitalWallet?.walletType,
          accountId: data.digitalWallet?.accountId?.replace(/./g, '*').slice(-4),
          walletHash: data.digitalWallet?.accountId ? crypto.createHash('sha256')
            .update(data.digitalWallet.accountId + crypto.randomBytes(8).toString('hex'))
            .digest('hex').slice(0, 8) : undefined,
        };
      default:
        return {};
    }
  }

  private detectCardBrand(cardNumber?: string): string {
    if (!cardNumber) return 'unknown';

    const number = cardNumber.replace(/\s/g, '');

    if (/^4/.test(number)) return 'visa';
    if (/^5[1-5]/.test(number)) return 'mastercard';
    if (/^3[47]/.test(number)) return 'amex';
    if (/^6/.test(number)) return 'discover';

    return 'unknown';
  }

  validateEncryptedFormat(encryptedData: string): boolean {
    if (!encryptedData) return false;

    const parts = encryptedData.split(':');
    if (parts.length !== 4) return false;

    try {
      Buffer.from(parts[0], 'hex'); // salt
      Buffer.from(parts[1], 'hex'); // iv
      Buffer.from(parts[2], 'hex'); // authTag
      Buffer.from(parts[3], 'hex'); // encrypted
      return true;
    } catch {
      return false;
    }
  }
  /**
   * Genera token de pago único
   */
  generatePaymentToken(): string {
    const timestamp = Date.now().toString();
    const randomBytes = crypto.randomBytes(16).toString('hex');
    const combined = timestamp + randomBytes;

    return crypto.createHash('sha256').update(combined).digest('hex');
  }

  /**
   * Encripta metadatos del pago
   */
  encryptMetadata(metadata: any): string {
    return this.encryptPaymentMethod(metadata);
  }

  /**
   * Desencripta metadatos del pago
   */
  decryptMetadata(encryptedMetadata: string): any {
    return this.decryptPaymentMethod(encryptedMetadata);
  }

  async migrateOldPaymentData(oldEncryptedData: string): Promise<string> {
    try {
      // Intentar descifrar con método antiguo
      const oldKey = crypto.scryptSync(this.baseKey, 'payment-salt', this.keyLength);

      const [ivHex, authTagHex, encrypted] = oldEncryptedData.split(':');
      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');

      const decipher = crypto.createDecipheriv(this.algorithm, oldKey, iv);
      decipher.setAAD(Buffer.from('anonymous-art-payment'));
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      const paymentData = JSON.parse(decrypted);

      // Re-cifrar con método seguro
      return this.encryptPaymentMethod(paymentData);
    } catch (error) {
      throw new Error('Failed to migrate old payment data: ' + error.message);
    }
  }
}