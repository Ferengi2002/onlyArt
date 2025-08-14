import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';

export enum PaymentStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
  REFUNDED = 'refunded',
  DISPUTED = 'disputed',
}

export enum PaymentType {
  PURCHASE = 'purchase',
  REFUND = 'refund',
  COMMISSION = 'commission',
  WITHDRAWAL = 'withdrawal',
}

@Entity('payments')
export class Payment {
  @PrimaryGeneratedColumn('uuid')
  id: string = uuidv4();

  // Referencias anónimas (UUIDs solamente)
  @Column()
  transactionReference: string; // UUID de la transacción

  @Column()
  buyerReference: string; // UUID del comprador

  @Column()
  sellerReference: string; // UUID del vendedor

  // Información del pago
  @Column({ type: 'decimal', precision: 15, scale: 2 })
  amount: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  platformFee: number;

  @Column({ type: 'decimal', precision: 15, scale: 2 })
  sellerAmount: number; // amount - platformFee

  @Column({ default: 'USD' })
  currency: string;

  @Column({ type: 'enum', enum: PaymentType })
  type: PaymentType;

  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  // Método de pago (encriptado)
  @Column()
  encryptedPaymentMethod: string;

  @Column()
  paymentMethodHash: string; // Para búsquedas sin desencriptar

  // Datos del procesador de pagos (encriptados)
  @Column({ type: 'text', nullable: true })
  encryptedProcessorData: string;

  @Column({ nullable: true })
  processorTransactionId: string; // ID del procesador externo

  @Column({ nullable: true })
  processorName: string; // stripe, paypal, etc.

  // Seguridad y auditoría
  @Column({ unique: true })
  paymentHash: string; // Hash único para el pago

  @Column({ type: 'text', nullable: true })
  failureReason: string;

  @Column({ default: 0 })
  retryAttempts: number;

  @Column({ type: 'timestamp', nullable: true })
  completedAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  expiresAt: Date;

  // Escrow para seguridad
  @Column({ default: false })
  isEscrow: boolean;

  @Column({ type: 'timestamp', nullable: true })
  escrowReleaseAt: Date;

  // Metadatos encriptados (información adicional sensible)
  @Column({ type: 'text', nullable: true })
  encryptedMetadata: string;

  // Logs de auditoría (sin información personal)
  @Column({ type: 'jsonb', default: '[]' })
  auditLog: Array<{
    timestamp: Date;
    action: string;
    status: PaymentStatus;
    note?: string;
  }>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Métodos helper
  get isCompleted(): boolean {
    return this.status === PaymentStatus.COMPLETED;
  }

  get canBeRefunded(): boolean {
    return this.isCompleted && this.type === PaymentType.PURCHASE;
  }

  get isExpired(): boolean {
    return this.expiresAt ? new Date() > this.expiresAt : false;
  }
}