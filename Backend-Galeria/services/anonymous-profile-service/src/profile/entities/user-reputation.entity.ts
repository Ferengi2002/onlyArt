import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToOne, JoinColumn } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AnonymousProfile } from './anonymous-profile.entity';

@Entity('user_reputations')
export class UserReputation {
  @PrimaryGeneratedColumn('uuid')
  id: string = uuidv4();

  @Column()
  profileId: string;

  // Reputation metrics (0-100 scale)
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 50.00 })
  overallScore: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 50.00 })
  artworkQuality: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 50.00 })
  customerService: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 50.00 })
  deliveryTime: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 50.00 })
  communication: number;

  // Review metrics
  @Column({ default: 0 })
  totalReviews: number;

  @Column({ default: 0 })
  positiveReviews: number;

  @Column({ default: 0 })
  neutralReviews: number;

  @Column({ default: 0 })
  negativeReviews: number;

  // Behavioral metrics
  @Column({ default: 0 })
  successfulTransactions: number;

  @Column({ default: 0 })
  cancelledTransactions: number;

  @Column({ default: 0 })
  disputedTransactions: number;

  // Trust indicators
  @Column({ default: false })
  isReliableSeller: boolean;

  @Column({ default: false })
  isReliableBuyer: boolean;

  @Column({ type: 'timestamp', nullable: true })
  lastReputationUpdate: Date;

  // Relationship
  @OneToOne(() => AnonymousProfile, profile => profile.reputation)
  @JoinColumn({ name: 'profileId' })
  profile: AnonymousProfile;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Helper methods
  get reputationLevel(): string {
    if (this.overallScore >= 90) return 'Excellent';
    if (this.overallScore >= 75) return 'Very Good';
    if (this.overallScore >= 60) return 'Good';
    if (this.overallScore >= 40) return 'Fair';
    return 'Poor';
  }

  get trustIndicators(): string[] {
    const indicators: string[] = []; // Tipo explícito aquí
    
    if (this.isReliableSeller) indicators.push('Reliable Seller');
    if (this.isReliableBuyer) indicators.push('Reliable Buyer');
    if (this.successfulTransactions >= 10) indicators.push('Experienced');
    if (this.positiveReviews > this.negativeReviews * 3) indicators.push('Highly Rated');
    
    return indicators;
  }
}