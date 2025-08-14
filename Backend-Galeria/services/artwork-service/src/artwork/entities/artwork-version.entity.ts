import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { Artwork } from './artwork.entity';

export enum VersionType {
  ORIGINAL = 'original',        // Alta resolución, solo comprador
  WATERMARKED = 'watermarked',  // Versión pública con marca de agua
  THUMBNAIL = 'thumbnail',      // Miniatura para listings
  PREVIEW = 'preview',          // Versión media para preview
}

@Entity('artwork_versions')
export class ArtworkVersion {
  @PrimaryGeneratedColumn('uuid')
  id: string = uuidv4();

  @Column()
  artworkId: string;

  @Column({ type: 'enum', enum: VersionType })
  type: VersionType;

  // File information
  @Column()
  fileName: string;

  @Column()
  filePath: string;

  @Column()
  fileSize: number;

  @Column()
  mimeType: string;

  // Image dimensions
  @Column()
  width: number;

  @Column()
  height: number;

  // Quality and compression info
  @Column({ nullable: true })
  quality: number; // 1-100

  @Column({ default: false })
  isCompressed: boolean;

  // Access control
  @Column({ default: true })
  isActive: boolean;

  @Column({ nullable: true })
  accessLevel: string; // 'public', 'purchaser', 'owner'

  // Processing metadata
  @Column({ type: 'jsonb', nullable: true })
  processingMetadata: {
    watermarkApplied?: boolean;
    compressionRatio?: number;
    processingTime?: number;
    filters?: string[];
  };

  // CDN and caching
  @Column({ nullable: true })
  cdnUrl: string;

  @Column({ nullable: true })
  cacheKey: string;

  // Relationship
  @ManyToOne(() => Artwork, artwork => artwork.versions)
  @JoinColumn({ name: 'artworkId' })
  artwork: Artwork;

  @CreateDateColumn()
  createdAt: Date;

  // Helper methods
  get isPubliclyAccessible(): boolean {
    return this.type === VersionType.WATERMARKED || 
           this.type === VersionType.THUMBNAIL || 
           this.type === VersionType.PREVIEW;
  }

  get requiresPurchase(): boolean {
    return this.type === VersionType.ORIGINAL;
  }

  get fileUrl(): string {
    return this.cdnUrl || `/uploads/artworks/${this.fileName}`;
  }
}