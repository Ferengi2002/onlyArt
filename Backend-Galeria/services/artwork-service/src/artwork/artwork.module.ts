import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import { HttpModule } from '@nestjs/axios';
import { ArtworkService } from './artwork.service';
import { ArtworkController } from './artwork.controller';
import { Artwork } from './entities/artwork.entity';
import { ArtworkVersion } from './entities/artwork-version.entity';
import { ImageProcessingModule } from '../image-processing/image-processing.module';
import { AuthModule } from '../auth/auth.module';
import { PublicImageController } from './image-public.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Artwork, ArtworkVersion]),
    MulterModule.register({
      dest: './uploads/temp',
    }),
    HttpModule, // ✅ NUEVO: Para comunicación con otros servicios
    ImageProcessingModule,
    AuthModule,
  ],
  controllers: [ArtworkController, PublicImageController],
  providers: [ArtworkService],
  exports: [ArtworkService],
})
export class ArtworkModule {}