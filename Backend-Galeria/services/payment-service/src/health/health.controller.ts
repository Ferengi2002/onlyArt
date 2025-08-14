import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'payment-service',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      features: {
        stripe_test_mode: process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') || false,
        escrow_enabled: true,
        encryption_enabled: true,
      }
    };
  }

  @Get('stripe')
  checkStripe() {
    const isTestMode = process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') || false;
    
    return {
      stripe_configured: !!process.env.STRIPE_SECRET_KEY,
      test_mode: isTestMode,
      webhook_configured: !!process.env.STRIPE_WEBHOOK_SECRET,
      status: isTestMode ? 'ready_for_testing' : 'production_mode',
    };
  }
}