import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class InternalAuthGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const internalToken = request.headers['x-internal-token'];
    const expectedToken = this.configService.get<string>('INTERNAL_API_TOKEN');

    if (!internalToken || !expectedToken) {
      throw new UnauthorizedException('Internal authentication required');
    }

    if (internalToken !== expectedToken) {
      throw new UnauthorizedException('Invalid internal token');
    }

    return true;
  }
}