import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { APP_GUARD } from '@nestjs/core';
import { ProxyModule } from './proxy/proxy.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { HealthController } from './health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),
    // ✅ CONFIGURACIÓN SEGURA PERO FUNCIONAL
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => {
        // ✅ Usar variable de entorno con fallback seguro para desarrollo
        const jwtSecret = configService.get<string>('JWT_SECRET') || 
                         'dev-jwt-secret-key-super-long-and-secure-for-development-only';
        
        const nodeEnv = configService.get<string>('NODE_ENV') || 'development';
        
        // ⚠️ Advertir en producción si usa el fallback
        if (nodeEnv === 'production' && jwtSecret.includes('dev-jwt-secret')) {
          console.error('❌ PRODUCTION SECURITY WARNING: Using development JWT secret!');
          console.error('🔒 Set JWT_SECRET environment variable for production');
        }

        console.log(`🔑 JWT Configuration loaded (${nodeEnv} mode)`);
        
        return {
          secret: jwtSecret,
          signOptions: { 
            expiresIn: '15m',
            algorithm: 'HS256' // ✅ Especificar algoritmo por seguridad
          },
          verifyOptions: {
            algorithms: ['HS256'], // ✅ Solo permitir HS256
            clockTolerance: 30 // ✅ 30 segundos de tolerancia para desync de reloj
          }
        };
      },
      inject: [ConfigService],
    }),
    ProxyModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {
  constructor(private configService: ConfigService) {
    this.validateConfiguration();
  }

  private validateConfiguration() {
    const nodeEnv = this.configService.get<string>('NODE_ENV') || 'development';
    const jwtSecret = this.configService.get<string>('JWT_SECRET');
    
    console.log('🛡️ API Gateway Security Status:');
    console.log(`   Environment: ${nodeEnv}`);
    
    if (!jwtSecret) {
      console.log('⚠️ JWT_SECRET not set, using development fallback');
    } else {
      console.log('✅ JWT_SECRET configured');
    }
    
    // ✅ Solo validar URLs críticas si están en uso
    const serviceUrls = this.getConfiguredServiceUrls();
    console.log(`   Service URLs: ${serviceUrls.length} configured`);
    
    if (nodeEnv === 'production') {
      this.validateProductionSecurity();
    }
  }

  private getConfiguredServiceUrls(): string[] {
    const urls = [
      'AUTH_SERVICE_URL',
      'PROFILE_SERVICE_URL',
      'ARTWORK_SERVICE_URL',
      'TRANSACTION_SERVICE_URL',
      'PAYMENT_SERVICE_URL'
    ];

    return urls.filter(urlKey => {
      const value = this.configService.get<string>(urlKey);
      return value && value.trim() !== '';
    });
  }

  private validateProductionSecurity() {
    const jwtSecret = this.configService.get<string>('JWT_SECRET');
    
    // ✅ Validaciones críticas solo en producción
    if (!jwtSecret) {
      console.error('❌ PRODUCTION ERROR: JWT_SECRET is required');
      process.exit(1);
    }
    
    if (jwtSecret.length < 32) {
      console.error('❌ PRODUCTION ERROR: JWT_SECRET too short (minimum 32 characters)');
      process.exit(1);
    }
    
    if (jwtSecret.includes('dev-jwt-secret')) {
      console.error('❌ PRODUCTION ERROR: Using development JWT secret');
      process.exit(1);
    }
    
    console.log('🔒 Production security validation passed');
  }
}