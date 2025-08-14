// services/anonymous-profile-service/src/profile/profile.controller.ts
import { Controller, Get, Post, Body, Patch, Param, Query, UseGuards, Req } from '@nestjs/common';
import { ProfileService } from './profile.service';
import { CreateProfileDto } from './dto/create-profile.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { CreateInteractionDto } from './dto/profile-interaction.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { InteractionType } from './entities/profile-interaction.entity';

@Controller('profiles')
@UseGuards(JwtAuthGuard)
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Post()
  async createProfile(@Body() createProfileDto: CreateProfileDto, @Req() req) {
    console.log('🎨 Creating profile for user:', req.user?.id);
    console.log('📝 Profile data:', createProfileDto);
    
    // IMPORTANTE: Establecer el userReference desde el token JWT
    if (!req.user?.id) {
      throw new Error('User ID not found in request');
    }
    
    createProfileDto.userReference = req.user.id;
    
    console.log('✅ Profile DTO with userReference:', createProfileDto);
    
    return this.profileService.createProfile(createProfileDto);
  }

  @Get('me')
  async getMyProfile(@Req() req) {
    console.log('👤 Getting profile for user:', req.user?.id);
    return this.profileService.getProfileByUserReference(req.user.id);
  }

  @Get('search')
  async searchProfiles(
    @Query('q') query: string,
    @Query('artistType') artistType: string,
    @Query('styles') styles: string,
    @Query('location') location: string,
  ) {
    const filters: any = {};
    
    if (artistType) filters.artistType = artistType;
    if (styles) filters.preferredStyles = styles.split(',');
    if (location) filters.location = location;

    return this.profileService.searchProfiles(query, filters);
  }

  @Get(':profileId')
  async getPublicProfile(@Param('profileId') profileId: string, @Req() req) {
    return this.profileService.getPublicProfile(profileId, req.user?.id);
  }

  @Patch('me')
  async updateMyProfile(@Body() updateProfileDto: UpdateProfileDto, @Req() req) {
    return this.profileService.updateProfile(req.user.id, updateProfileDto);
  }

  @Patch('me/settings')
  async updateMySettings(@Body() updateSettingsDto: UpdateSettingsDto, @Req() req) {
    return this.profileService.updateSettings(req.user.id, updateSettingsDto);
  }

  @Post('interactions')
  async createInteraction(@Body() createInteractionDto: CreateInteractionDto, @Req() req) {
    return this.profileService.trackInteraction(createInteractionDto, req.user.id);
  }

  @Get('me/interactions')
  async getMyInteractions(@Query('type') type: InteractionType, @Req() req) {
    return this.profileService.getProfileInteractions(req.user.id, type);
  }

  // Internal endpoints for other services
  @Patch('internal/:userReference/stats')
  async updateProfileStats(
    @Param('userReference') userReference: string,
    @Body() stats: any,
  ) {
    return this.profileService.updateProfileStats(userReference, stats);
  }

  @Patch('internal/:userReference/reputation')
  async updateReputation(
    @Param('userReference') userReference: string,
    @Body() metrics: any,
  ) {
    return this.profileService.updateReputation(userReference, metrics);
  }
}