import { Injectable, NotFoundException, ConflictException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, ILike } from 'typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject } from '@nestjs/common';
import { Cache } from 'cache-manager';
import { AnonymousProfile, ProfileStatus } from './entities/anonymous-profile.entity';
import { UserReputation } from './entities/user-reputation.entity';
import { ProfileSettings } from './entities/profile-settings.entity';
import { ProfileInteraction, InteractionType } from './entities/profile-interaction.entity';
import { CreateProfileDto } from './dto/create-profile.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { CreateInteractionDto } from './dto/profile-interaction.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';

@Injectable()
export class ProfileService {
  constructor(
    @InjectRepository(AnonymousProfile)
    private readonly profileRepository: Repository<AnonymousProfile>,
    @InjectRepository(UserReputation)
    private readonly reputationRepository: Repository<UserReputation>,
    @InjectRepository(ProfileSettings)
    private readonly settingsRepository: Repository<ProfileSettings>,
    @InjectRepository(ProfileInteraction)
    private readonly interactionRepository: Repository<ProfileInteraction>,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
  ) {}

  async createProfile(createProfileDto: CreateProfileDto): Promise<AnonymousProfile> {
    const { userReference, username } = createProfileDto;

    // Check if profile already exists for this user
    const existingProfile = await this.profileRepository.findOne({
      where: { userReference },
    });

    if (existingProfile) {
      throw new ConflictException('Profile already exists for this user');
    }

    // Check if username is available
    const existingUsername = await this.profileRepository.findOne({
      where: { username },
    });

    if (existingUsername) {
      throw new ConflictException('Username already taken');
    }

    // Validate username for personal information
    if (this.containsPersonalInfo(username)) {
      throw new BadRequestException('Username cannot contain personal information');
    }

    // Create profile
    const profile = this.profileRepository.create(createProfileDto);
    const savedProfile = await this.profileRepository.save(profile);

    // Create default reputation
    const reputation = this.reputationRepository.create({
      profileId: savedProfile.id,
    });
    await this.reputationRepository.save(reputation);

    // Create default settings
    const settings = this.settingsRepository.create({
      profileId: savedProfile.id,
    });
    await this.settingsRepository.save(settings);

    // Clear cache
    await this.clearProfileCache(savedProfile.id);

    return savedProfile;
  }

  async getProfileByUserReference(userReference: string): Promise<AnonymousProfile> {
    const cacheKey = `profile:user:${userReference}`;
    const cached = await this.cacheManager.get<AnonymousProfile>(cacheKey);

    if (cached) {
      return cached;
    }

    const profile = await this.profileRepository.findOne({
      where: { userReference, status: ProfileStatus.ACTIVE },
      relations: ['reputation', 'settings'],
    });

    if (!profile) {
      throw new NotFoundException('Profile not found');
    }

    await this.cacheManager.set(cacheKey, profile, 300);
    return profile;
  }

  async getPublicProfile(profileId: string, requestingUserReference?: string): Promise<any> {
    const cacheKey = `public:profile:${profileId}`;
    const cached = await this.cacheManager.get(cacheKey);

    if (cached) {
      // Track view if different user
      if (requestingUserReference) {
        await this.trackInteraction({
          profileId,
          type: InteractionType.VIEW,
        }, requestingUserReference);
      }
      return cached;
    }

    const profile = await this.profileRepository.findOne({
      where: { 
        id: profileId, 
        status: ProfileStatus.ACTIVE,
        isPublic: true 
      },
      relations: ['reputation', 'settings'],
    });

    if (!profile) {
      throw new NotFoundException('Profile not found or not public');
    }

    // Check if requesting user is blocked
    if (requestingUserReference && profile.settings?.blockedUsers?.includes(requestingUserReference)) {
      throw new ForbiddenException('Access denied');
    }

    // Apply privacy settings
    const publicProfile = this.applyPrivacySettings(profile);

    await this.cacheManager.set(cacheKey, publicProfile, 300);

    // Track view if different user
    if (requestingUserReference && requestingUserReference !== profile.userReference) {
      await this.trackInteraction({
        profileId,
        type: InteractionType.VIEW,
      }, requestingUserReference);
    }

    return publicProfile;
  }

  async updateProfile(userReference: string, updateProfileDto: UpdateProfileDto): Promise<AnonymousProfile> {
    const profile = await this.getProfileByUserReference(userReference);

    // Check username availability if changing
    if (updateProfileDto.username && updateProfileDto.username !== profile.username) {
      const existingUsername = await this.profileRepository.findOne({
        where: { username: updateProfileDto.username },
      });

      if (existingUsername) {
        throw new ConflictException('Username already taken');
      }

      if (this.containsPersonalInfo(updateProfileDto.username)) {
        throw new BadRequestException('Username cannot contain personal information');
      }
    }

    // Update profile
    Object.assign(profile, updateProfileDto);
    const updatedProfile = await this.profileRepository.save(profile);

    // Clear cache
    await this.clearProfileCache(profile.id);

    return updatedProfile;
  }

  async updateSettings(userReference: string, updateSettingsDto: UpdateSettingsDto): Promise<ProfileSettings> {
    const profile = await this.getProfileByUserReference(userReference);
    
    let settings = await this.settingsRepository.findOne({
      where: { profileId: profile.id },
    });

    if (!settings) {
      settings = this.settingsRepository.create({
        profileId: profile.id,
        ...updateSettingsDto,
      });
    } else {
      Object.assign(settings, updateSettingsDto);
    }

    const updatedSettings = await this.settingsRepository.save(settings);

    // Clear cache
    await this.clearProfileCache(profile.id);

    return updatedSettings;
  }

  async searchProfiles(query: string, filters?: any): Promise<AnonymousProfile[]> {
    const queryBuilder = this.profileRepository.createQueryBuilder('profile')
      .leftJoinAndSelect('profile.reputation', 'reputation')
      .where('profile.status = :status', { status: ProfileStatus.ACTIVE })
      .andWhere('profile.isPublic = :isPublic', { isPublic: true });

    if (query) {
      queryBuilder.andWhere(
        '(profile.username ILIKE :query OR profile.bio ILIKE :query)',
        { query: `%${query}%` }
      );
    }

    if (filters?.artistType) {
      queryBuilder.andWhere('profile.artistType = :artistType', { artistType: filters.artistType });
    }

    if (filters?.preferredStyles?.length > 0) {
      queryBuilder.andWhere('profile.preferredStyles && :styles', { styles: filters.preferredStyles });
    }

    if (filters?.location) {
      queryBuilder.andWhere('profile.generalLocation ILIKE :location', { location: `%${filters.location}%` });
    }

    // Order by reputation and activity
    queryBuilder
      .orderBy('reputation.overallScore', 'DESC')
      .addOrderBy('profile.totalArtworks', 'DESC')
      .limit(50);

    const profiles = await queryBuilder.getMany();

    // Apply privacy settings to each profile
    return profiles.map(profile => this.applyPrivacySettings(profile));
  }

  async trackInteraction(createInteractionDto: CreateInteractionDto, fromUserReference: string): Promise<void> {
    const { profileId, type, content } = createInteractionDto;

    // Prevent self-interaction
    const profile = await this.profileRepository.findOne({ where: { id: profileId } });
    if (profile?.userReference === fromUserReference) {
      return;
    }

    // Check for existing interaction of the same type (for likes, follows)
    if ([InteractionType.LIKE, InteractionType.FOLLOW].includes(type)) {
      const existing = await this.interactionRepository.findOne({
        where: {
          profileId,
          fromUserReference,
          type,
          isActive: true,
        },
      });

      if (existing) {
        // Toggle interaction
        existing.isActive = false;
        await this.interactionRepository.save(existing);
        
        // Update profile metrics
        if (type === InteractionType.LIKE) {
          await this.profileRepository.decrement({ id: profileId }, 'likesReceived', 1);
        }
        return;
      }
    }

    // Create new interaction
    const interaction = this.interactionRepository.create({
      profileId,
      fromUserReference,
      type,
      content,
    });

    await this.interactionRepository.save(interaction);

    // Update profile metrics
    if (type === InteractionType.LIKE) {
      await this.profileRepository.increment({ id: profileId }, 'likesReceived', 1);
    } else if (type === InteractionType.VIEW) {
      await this.profileRepository.increment({ id: profileId }, 'viewsReceived', 1);
    }

    // Clear cache
    await this.clearProfileCache(profileId);
  }

  async getProfileInteractions(userReference: string, type?: InteractionType): Promise<ProfileInteraction[]> {
    const profile = await this.getProfileByUserReference(userReference);

    const query = this.interactionRepository.createQueryBuilder('interaction')
      .where('interaction.profileId = :profileId', { profileId: profile.id })
      .andWhere('interaction.isActive = :isActive', { isActive: true })
      .orderBy('interaction.createdAt', 'DESC');

    if (type) {
      query.andWhere('interaction.type = :type', { type });
    }

    return query.limit(100).getMany();
  }

  async updateProfileStats(userReference: string, stats: Partial<{ totalArtworks: number; totalSales: number; totalPurchases: number }>): Promise<void> {
    const profile = await this.getProfileByUserReference(userReference);

    if (stats.totalArtworks !== undefined) {
      profile.totalArtworks = stats.totalArtworks;
    }

    if (stats.totalSales !== undefined) {
      profile.totalSales = stats.totalSales;
    }

    if (stats.totalPurchases !== undefined) {
      profile.totalPurchases = stats.totalPurchases;
    }

    await this.profileRepository.save(profile);
    await this.clearProfileCache(profile.id);
  }

  async updateReputation(userReference: string, metrics: Partial<UserReputation>): Promise<UserReputation> {
    const profile = await this.getProfileByUserReference(userReference);
    
    let reputation = await this.reputationRepository.findOne({
      where: { profileId: profile.id },
    });

    if (!reputation) {
      reputation = this.reputationRepository.create({
        profileId: profile.id,
        ...metrics,
      });
    } else {
      Object.assign(reputation, metrics);
      reputation.lastReputationUpdate = new Date();
    }

    // Recalculate overall score
    reputation.overallScore = this.calculateOverallScore(reputation);

    const updatedReputation = await this.reputationRepository.save(reputation);
    await this.clearProfileCache(profile.id);

    return updatedReputation;
  }

  private calculateOverallScore(reputation: UserReputation): number {
    const weights = {
      artworkQuality: 0.3,
      customerService: 0.25,
      deliveryTime: 0.25,
      communication: 0.2,
    };

    return (
      reputation.artworkQuality * weights.artworkQuality +
      reputation.customerService * weights.customerService +
      reputation.deliveryTime * weights.deliveryTime +
      reputation.communication * weights.communication
    );
  }

  private applyPrivacySettings(profile: AnonymousProfile): any {
    const settings = profile.settings;
    const publicData: any = {
      id: profile.id,
      username: profile.username,
      bio: profile.bio,
      avatarUrl: profile.avatarUrl,
      isVerified: profile.isVerified,
      likesReceived: profile.likesReceived,
      viewsReceived: profile.viewsReceived,
      createdAt: profile.createdAt,
    };

    if (!settings) {
      return publicData;
    }

    if (settings.showArtistType) {
      publicData.artistType = profile.artistType;
    }

    if (settings.showPreferredStyles) {
      publicData.preferredStyles = profile.preferredStyles;
      publicData.preferredMediums = profile.preferredMediums;
    }

    if (settings.showGeneralLocation) {
      publicData.generalLocation = profile.generalLocation;
    }

    if (settings.showTotalArtworks) {
      publicData.totalArtworks = profile.totalArtworks;
    }

    if (settings.showTotalSales) {
      publicData.totalSales = profile.totalSales;
    }

    // Add reputation if available
    if (profile.reputation) {
      publicData.reputation = {
        overallScore: profile.reputation.overallScore,
        reputationLevel: profile.reputation.reputationLevel,
        totalReviews: profile.reputation.totalReviews,
        trustIndicators: profile.reputation.trustIndicators,
      };
    }

    return publicData;
  }

  private containsPersonalInfo(username: string): boolean {
    const patterns = [
      /\b\d{4,}\b/, // 4+ consecutive numbers (could be years, IDs, etc.)
      /@/, // Email indicators
      /\.(com|org|net|edu|gov)/, // Domain extensions
      /\b(admin|root|test|demo|null|undefined)\b/i, // Common system names
      /\b(john|jane|smith|johnson|williams|brown|jones|garcia|miller|davis|rodriguez|martinez|hernandez|lopez|gonzalez|wilson|anderson|thomas|taylor|moore|jackson|martin|lee|perez|thompson|white|harris|sanchez|clark|ramirez|lewis|robinson|walker|young|allen|king|wright|scott|torres|nguyen|hill|flores|green|adams|nelson|baker|hall|rivera|campbell|mitchell|carter|roberts)\b/i, // Common names
      /\b(password|123|qwerty|admin|user|guest)\b/i, // Common weak patterns
    ];

    return patterns.some(pattern => pattern.test(username));
  }

  private async clearProfileCache(profileId: string): Promise<void> {
    const keys = [
      `profile:${profileId}`,
      `public:profile:${profileId}`,
      `profile:user:*`, // This would require a more sophisticated cache clearing strategy
    ];

    for (const key of keys) {
      await this.cacheManager.del(key);
    }
  }
}