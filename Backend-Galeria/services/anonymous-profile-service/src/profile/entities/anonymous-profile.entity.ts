import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToOne, OneToMany } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { UserReputation } from './user-reputation.entity';
import { ProfileSettings } from './profile-settings.entity';
import { ProfileInteraction } from './profile-interaction.entity';

export enum ArtistType {
  DIGITAL = 'digital',
  TRADITIONAL = 'traditional',
  MIXED = 'mixed',
  PHOTOGRAPHY = 'photography',
  SCULPTURE = 'sculpture',
  OTHER = 'other',
}

export enum ProfileStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  SUSPENDED = 'suspended',
}

@Entity('anonymous_profiles')
export class AnonymousProfile {
  @PrimaryGeneratedColumn('uuid')
  id: string = uuidv4();

  // Reference to user in auth service (UUID only)
  @Column({ unique: true })
  userReference: string;

  // Anonymous public information
  @Column({ unique: true, length: 20 })
  username: string;

  @Column({ nullable: true, length: 500 })
  bio: string;

  @Column({ type: 'enum', enum: ArtistType, nullable: true })
  artistType: ArtistType;

  @Column({ type: 'simple-array', nullable: true })
  preferredStyles: string[];

  @Column({ type: 'simple-array', nullable: true })
  preferredMediums: string[];

  // Avatar (generated or uploaded - no personal photos)
  @Column({ nullable: true })
  avatarUrl: string;

  // Public statistics
  @Column({ default: 0 })
  totalArtworks: number;

  @Column({ default: 0 })
  totalSales: number;

  @Column({ default: 0 })
  totalPurchases: number;

  // Profile status and visibility
  @Column({ type: 'enum', enum: ProfileStatus, default: ProfileStatus.ACTIVE })
  status: ProfileStatus;

  @Column({ default: true })
  isPublic: boolean;

  @Column({ default: false })
  isVerified: boolean;

  // Anonymous engagement metrics
  @Column({ default: 0 })
  likesReceived: number;

  @Column({ default: 0 })
  viewsReceived: number;

  // Content filtering flags
  @Column({ type: 'jsonb', default: '[]' })
  contentFlags: Array<{
    type: string;
    reason: string;
    timestamp: Date;
    reviewedBy: string;
  }>;

  // Anonymous location (city/country only, no precise location)
  @Column({ nullable: true, length: 100 })
  generalLocation: string;

  // Relationships
  @OneToOne(() => UserReputation, reputation => reputation.profile)
  reputation: UserReputation;

  @OneToOne(() => ProfileSettings, settings => settings.profile)
  settings: ProfileSettings;

  @OneToMany(() => ProfileInteraction, interaction => interaction.profile)
  interactions: ProfileInteraction[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Virtual properties for privacy
  get displayName(): string {
    return this.isVerified ? `${this.username} ✓` : this.username;
  }

  get publicProfile() {
    return {
      id: this.id,
      username: this.username,
      bio: this.bio,
      artistType: this.artistType,
      preferredStyles: this.preferredStyles,
      preferredMediums: this.preferredMediums,
      avatarUrl: this.avatarUrl,
      totalArtworks: this.totalArtworks,
      totalSales: this.totalSales,
      likesReceived: this.likesReceived,
      isVerified: this.isVerified,
      generalLocation: this.generalLocation,
      createdAt: this.createdAt,
    };
  }
}