import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'identity-vault-service',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    };
  }
}