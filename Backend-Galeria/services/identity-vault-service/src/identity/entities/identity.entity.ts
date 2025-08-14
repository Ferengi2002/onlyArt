import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';

@Entity('identities')
export class Identity {
  @PrimaryGeneratedColumn('uuid')
  id: string = uuidv4();

  // Reference to user in auth service (never store actual user data here)
  @Column({ unique: true })
  userReference: string;

  // Encrypted personal data
  @Column({ type: 'text' })
  encryptedEmail: string;

  @Column({ type: 'text', nullable: true })
  encryptedFullName: string;

  @Column({ type: 'text', nullable: true })
  encryptedAddress: string;

  @Column({ type: 'text', nullable: true })
  encryptedPhone: string;

  @Column({ type: 'text', nullable: true })
  encryptedBillingInfo: string;

  // Hashed values for searching (one-way)
  @Column({ unique: true })
  emailHash: string;

  @Column({ nullable: true })
  fullNameHash: string;

  // Access tracking
  @Column({ type: 'jsonb', default: '[]' })
  accessLog: Array<{
    timestamp: Date;
    accessType: string;
    requestedBy: string;
  }>;

  // Data retention
  @Column({ type: 'timestamp', nullable: true })
  dataRetentionExpiry: Date;

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
