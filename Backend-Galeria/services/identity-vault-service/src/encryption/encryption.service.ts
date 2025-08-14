import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

@Injectable()
export class EncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly keyLength = 32;
  private readonly ivLength = 16;
  private readonly tagLength = 16;
  private readonly saltLength = 16;
  private readonly baseKey: Buffer;

  constructor(private readonly configService: ConfigService) {
    const encryptionKey = this.configService.get<string>('ENCRYPTION_KEY');
    if (!encryptionKey || encryptionKey.length < 32) {
      throw new Error('ENCRYPTION_KEY must be at least 32 characters long');
    }

    // Derive a consistent key from the provided key
    this.baseKey = Buffer.from(encryptionKey, 'utf8');
  }

  private deriveKey(salt: Buffer): Buffer {
    return crypto.scryptSync(this.baseKey, salt, this.keyLength);
  }

  encrypt(text: string): string {
    if (!text) return '';

    const iv = crypto.randomBytes(this.ivLength);
    const cipher = crypto.createCipheriv(this.algorithm, this.baseKey, iv);
    cipher.setAAD(Buffer.from('anonymous-art-gallery'));

    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    // Combine IV + authTag + encrypted data
    return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
  }

  decrypt(encryptedText: string): string {
    if (!encryptedText) return '';

    try {
      // 🔓 Extraer componentes: salt:iv:authTag:encrypted
      const [saltHex, ivHex, authTagHex, encrypted] = encryptedText.split(':');

      if (!saltHex || !ivHex || !authTagHex || !encrypted) {
        throw new Error('Invalid encrypted data format');
      }

      // Reconstruir buffers
      const salt = Buffer.from(saltHex, 'hex');
      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');

      // 🔐 Derivar la misma clave usando el salt original
      const key = this.deriveKey(salt);

      const decipher = crypto.createDecipheriv(this.algorithm, key, iv);
      decipher.setAAD(Buffer.from('anonymous-art-gallery'));
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      throw new Error('Failed to decrypt data: ' + error.message);
    }
  }

  /**
   * Hash data for searching (one-way)
   * @param text - Text to hash
   * @returns SHA-256 hash
   */
  hash(text: string): string {
    const textSalt = crypto.createHash('sha256').update(text).digest();
    return crypto.createHash('sha256').update(text + textSalt.toString('hex')).digest('hex');
  }

  hashWithSalt(text: string, providedSalt?: string): { hash: string; salt: string } {
    const salt = providedSalt || crypto.randomBytes(16).toString('hex');
    const hash = crypto.createHash('sha256').update(text + salt).digest('hex');
    
    return { hash, salt };
  }
  /**
   * Generate a secure random token
   * @param length - Token length in bytes
   * @returns Random token
   */
  generateToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  validateEncryptedFormat(encryptedText: string): boolean {
    if (!encryptedText) return false;
    
    const parts = encryptedText.split(':');
    if (parts.length !== 4) return false;
    
    try {
      // Verificar que cada parte sea hex válido
      Buffer.from(parts[0], 'hex'); // salt
      Buffer.from(parts[1], 'hex'); // iv
      Buffer.from(parts[2], 'hex'); // authTag
      Buffer.from(parts[3], 'hex'); // encrypted
      return true;
    } catch {
      return false;
    }
  }

  async migrateOldEncryption(oldEncryptedText: string, oldSalt: string = 'salt'): Promise<string> {
    try {
      // Intentar descifrar con el método antiguo
      const oldKey = crypto.scryptSync(this.baseKey, oldSalt, this.keyLength);
      
      const [ivHex, authTagHex, encrypted] = oldEncryptedText.split(':');
      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');
      
      const decipher = crypto.createDecipheriv(this.algorithm, oldKey, iv);
      decipher.setAAD(Buffer.from('anonymous-art-gallery'));
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      // Re-cifrar con el nuevo método seguro
      return this.encrypt(decrypted);
    } catch (error) {
      throw new Error('Failed to migrate old encryption: ' + error.message);
    }
  }
}
