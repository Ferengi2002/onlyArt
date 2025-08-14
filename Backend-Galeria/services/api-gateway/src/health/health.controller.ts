import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/jwt-auth.guard';

@Controller('health')
export class HealthController {
  @Get()
  @Public() // Marcar como ruta pública
  check() {
    return {
      status: 'ok',
      service: 'api-gateway',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    };
  }
}