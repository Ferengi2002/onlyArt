import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { HttpModule } from '@nestjs/axios';
import { PaymentService } from './payment.service';
import { PaymentController } from './payment.controller';
import { Payment } from './entities/payment.entity';
import { PaymentMethod } from './entities/payment-method.entity';
import { EncryptionModule } from '../encryption/encryption.module';
import { EscrowModule } from '../escrow/escrow.module';
import { AuthModule } from '../auth/auth.module';
import { InternalPaymentController } from './internal-payment.controller';
@Module({
  imports: [
    TypeOrmModule.forFeature([Payment, PaymentMethod]),
    HttpModule,
    JwtModule.register({ // ← AGREGAR ESTO
      secret: process.env.JWT_SECRET || 'your-secret-key',
      signOptions: { expiresIn: '15m' },
    }),
    EncryptionModule,
    EscrowModule,
    AuthModule,
  ],
  controllers: [PaymentController, InternalPaymentController],
  providers: [PaymentService],
  exports: [PaymentService],
})
export class PaymentModule {}