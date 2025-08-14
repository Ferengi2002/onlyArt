import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { PaymentModule } from './payment/payment.module';
import { EncryptionModule } from './encryption/encryption.module';
import { EscrowModule } from './escrow/escrow.module';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { Payment } from './payment/entities/payment.entity';
import { PaymentMethod } from './payment/entities/payment-method.entity';
import { PaymentEscrow } from './escrow/entities/payment-escrow.entity';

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
      database: process.env.DB_DATABASE || 'payment_db',
      entities: [Payment, PaymentMethod, PaymentEscrow],
      synchronize: process.env.NODE_ENV !== 'production',
      logging: process.env.NODE_ENV === 'development',
    }),
    ScheduleModule.forRoot(), // Para los cron jobs de escrow
    PaymentModule,
    EncryptionModule,
    EscrowModule,
    AuthModule,
    HealthModule,
  ],
})
export class AppModule {}