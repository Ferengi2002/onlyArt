import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { ArtworkModule } from './artwork/artwork.module';
import { ImageProcessingModule } from './image-processing/image-processing.module';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { Artwork } from './artwork/entities/artwork.entity';
import { ArtworkVersion } from './artwork/entities/artwork-version.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432') || 5432,
      username: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      database: process.env.DB_DATABASE || 'artwork_db',
      entities: [Artwork, ArtworkVersion],
      synchronize: process.env.NODE_ENV !== 'production',
      logging: process.env.NODE_ENV === 'development',
    }),
    // Servir archivos estáticos de imágenes procesadas
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'processed'),
      serveRoot: '/images',
    }),
    ArtworkModule,
    ImageProcessingModule,
    AuthModule,
    HealthModule,
  ],
})
export class AppModule {}