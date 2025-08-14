// services/artwork-service/src/artwork/entities/artwork.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { ArtworkVersion } from './artwork-version.entity';

export enum ArtworkStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  SOLD = 'sold',
  REMOVED = 'removed',
}

export enum ArtworkCategory {
  DIGITAL_ART = 'digital_art',
  PHOTOGRAPHY = 'photography',
  ILLUSTRATION = 'illustration',
  CONCEPT_ART = 'concept_art',
  MIXED_MEDIA = 'mixed_media',
  OTHER = 'other',
}

@Entity('artworks')
export class Artwork {
  @PrimaryGeneratedColumn('uuid')
  id: string = uuidv4();

  // Reference to the author (from auth service)
  @Column()
  authorReference: string;

  // Basic artwork information
  @Column({ length: 100 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'enum', enum: ArtworkCategory })
  category: ArtworkCategory;

  @Column({ type: 'simple-array', nullable: true })
  tags: string[];

  // Pricing and availability
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  price: number;

  @Column({ default: true })
  isForSale: boolean;

  @Column({ default: false })
  allowCommissions: boolean;

  // Status and visibility
  @Column({ type: 'enum', enum: ArtworkStatus, default: ArtworkStatus.DRAFT })
  status: ArtworkStatus;

  @Column({ default: true })
  isPublic: boolean;

  // Technical metadata - AHORA OPCIONALES
  @Column({ nullable: true })
  originalFileName: string;

  @Column({ nullable: true }) // CAMBIO: ahora nullable
  fileSize: number; // in bytes

  @Column({ nullable: true }) // CAMBIO: ahora nullable
  mimeType: string;

  @Column({ nullable: true }) // CAMBIO: ahora nullable
  width: number;

  @Column({ nullable: true }) // CAMBIO: ahora nullable
  height: number;

  // Engagement metrics
  @Column({ default: 0 })
  viewCount: number;

  @Column({ default: 0 })
  likeCount: number;

  @Column({ default: 0 })
  downloadCount: number;

  // Content safety
  @Column({ default: false })
  isExplicit: boolean;

  @Column({ default: false })
  isReported: boolean;

  @Column({ type: 'jsonb', default: '[]' })
  contentFlags: Array<{
    type: string;
    reason: string;
    timestamp: Date;
    reportedBy: string;
  }>;

  // Anonymous location (optional)
  @Column({ nullable: true, length: 100 })
  createdLocation: string;

  // Relationships
  @OneToMany(() => ArtworkVersion, version => version.artwork)
  versions: ArtworkVersion[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Virtual properties
  get isOwner(): boolean {
    // This would be set by the service based on the requesting user
    return false;
  }

  get hasImage(): boolean {
    return this.fileSize !== null && this.width !== null && this.height !== null;
  }

  get publicMetadata() {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      category: this.category,
      tags: this.tags,
      price: this.isForSale ? this.price : null,
      isForSale: this.isForSale,
      allowCommissions: this.allowCommissions,
      width: this.width,
      height: this.height,
      viewCount: this.viewCount,
      likeCount: this.likeCount,
      isExplicit: this.isExplicit,
      hasImage: this.hasImage,
      createdAt: this.createdAt,
    };
  }
}