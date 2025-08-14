import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';

export enum PaymentMethodType {
  CREDIT_CARD = 'credit_card',
  DEBIT_CARD = 'debit_card',
  BANK_TRANSFER = 'bank_transfer',
  DIGITAL_WALLET = 'digital_wallet',
  CRYPTOCURRENCY = 'cryptocurrency',
}

@Entity('payment_methods')
export class PaymentMethod {
  @PrimaryGeneratedColumn('uuid')
  id: string = uuidv4();

  @Column()
  userReference: string; // UUID del usuario

  @Column({ type: 'enum', enum: PaymentMethodType })
  type: PaymentMethodType;

  // Datos encriptados
  @Column({ type: 'text' })
  encryptedData: string; // Datos completos de la tarjeta/método

  @Column()
  dataHash: string; // Para detectar duplicados

  // Información parcial para mostrar al usuario (no sensible)
  @Column({ nullable: true })
  lastFourDigits: string; // Últimos 4 dígitos de tarjeta

  @Column({ nullable: true })
  cardBrand: string; // visa, mastercard, etc.

  @Column({ nullable: true })
  expiryMonth: number;

  @Column({ nullable: true })
  expiryYear: number;

  // Token del procesador (si aplica)
  @Column({ nullable: true })
  processorToken: string;

  @Column({ nullable: true })
  processorName: string;

  // Estado y configuración
  @Column({ default: true })
  isActive: boolean;

  @Column({ default: false })
  isDefault: boolean;

  @Column({ default: false })
  isVerified: boolean;

  @Column({ type: 'timestamp', nullable: true })
  lastUsedAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}