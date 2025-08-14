import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToOne, JoinColumn } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AnonymousProfile } from './anonymous-profile.entity';

@Entity('profile_settings')
export class ProfileSettings {
  @PrimaryGeneratedColumn('uuid')
  id: string = uuidv4();

  @Column()
  profileId: string;

  // Privacy settings
  @Column({ default: true })
  showArtistType: boolean;

  @Column({ default: true })
  showPreferredStyles: boolean;

  @Column({ default: true })
  showGeneralLocation: boolean;

  @Column({ default: true })
  showTotalArtworks: boolean;

  @Column({ default: false })
  showTotalSales: boolean; // More sensitive information

  @Column({ default: true })
  allowDirectMessages: boolean;

  @Column({ default: true })
  allowCommissions: boolean;

  // Notification preferences
  @Column({ default: true })
  notifyOnLike: boolean;

  @Column({ default: true })
  notifyOnComment: boolean;

  @Column({ default: true })
  notifyOnPurchase: boolean;

  @Column({ default: true })
  notifyOnCommissionRequest: boolean;

  @Column({ default: false })
  notifyOnProfileView: boolean;

  // Content preferences
  @Column({ type: 'simple-array', default: '' })
  blockedUsers: string[]; // Array of user UUIDs

  @Column({ type: 'simple-array', default: '' })
  preferredLanguages: string[];

  @Column({ default: false })
  showMatureContent: boolean;

  @Column({ default: true })
  enableSearchIndexing: boolean;

  // Interaction limits
  @Column({ default: 100 })
  maxDailyMessages: number;

  @Column({ default: 5 })
  maxSimultaneousCommissions: number;

  // Relationship
  @OneToOne(() => AnonymousProfile, profile => profile.settings)
  @JoinColumn({ name: 'profileId' })
  profile: AnonymousProfile;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}