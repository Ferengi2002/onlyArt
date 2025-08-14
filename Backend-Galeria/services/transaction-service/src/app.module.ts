import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@nestjs/axios'; // NUEVO
import { TransactionModule } from './transaction/transaction.module';
import { ArtworkModule } from './artwork/artwork.module'; // NUEVO
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { Transaction } from './transaction/entities/transaction.entity';
import { TransactionItem } from './transaction/entities/transaction-item.entity';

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
      database: process.env.DB_DATABASE || 'transaction_db',
      entities: [Transaction, TransactionItem],
      synchronize: process.env.NODE_ENV !== 'production',
      logging: process.env.NODE_ENV === 'development',
    }),
    HttpModule, // NUEVO: Para hacer llamadas HTTP
    TransactionModule,
    ArtworkModule, // NUEVO
    AuthModule,
    HealthModule,
  ],
})
export class AppModule {}