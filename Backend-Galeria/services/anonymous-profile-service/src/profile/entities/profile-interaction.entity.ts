import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AnonymousProfile } from './anonymous-profile.entity';

export enum InteractionType {
  LIKE = 'like',
  VIEW = 'view',
  COMMENT = 'comment',
  FOLLOW = 'follow',
  BLOCK = 'block',
  REPORT = 'report',
}

@Entity('profile_interactions')
export class ProfileInteraction {
  @PrimaryGeneratedColumn('uuid')
  id: string = uuidv4();

  @Column()
  profileId: string; // Profile that received the interaction

  @Column()
  fromUserReference: string; // User who performed the interaction (UUID only)

  @Column({ type: 'enum', enum: InteractionType })
  type: InteractionType;

  @Column({ nullable: true, length: 500 })
  content: string; // For comments or reports

  @Column({ default: true })
  isActive: boolean;

  // Metadata
  @Column({ nullable: true })
  ipAddress: string; // For security/spam detection

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;

  // Relationship
  @ManyToOne(() => AnonymousProfile, profile => profile.interactions)
  @JoinColumn({ name: 'profileId' })
  profile: AnonymousProfile;

  @CreateDateColumn()
  createdAt: Date;
}
