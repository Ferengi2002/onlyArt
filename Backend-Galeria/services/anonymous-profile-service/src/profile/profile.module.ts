import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ProfileService } from './profile.service';
import { ProfileController } from './profile.controller';
import { AnonymousProfile } from './entities/anonymous-profile.entity';
import { UserReputation } from './entities/user-reputation.entity';
import { ProfileSettings } from './entities/profile-settings.entity';
import { ProfileInteraction } from './entities/profile-interaction.entity';
import { JwtStrategy } from '../auth/jwt.strategy';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AnonymousProfile,
      UserReputation,
      ProfileSettings,
      ProfileInteraction,
    ]),
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'your-secret-key',
      signOptions: { expiresIn: '15m' },
    }),
  ],
  controllers: [ProfileController],
  providers: [ProfileService, JwtStrategy, JwtAuthGuard],
  exports: [ProfileService],
})
export class ProfileModule {}