import { Controller, All, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { ProxyService } from './proxy.service';
import { Public } from '../auth/jwt-auth.guard';

@Controller()
export class ProxyController {
  constructor(private readonly proxyService: ProxyService) {}

  // Rutas públicas específicas - IMPORTANTE: estas deben ir ANTES de la ruta catch-all
  @All('auth/login')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async authLogin(@Req() req: Request, @Res() res: Response) {
    console.log('🔓 Public route: auth/login');
    return this.proxyService.forwardRequest(req, res);
  }

  @All('auth/register')
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async authRegister(@Req() req: Request, @Res() res: Response) {
    console.log('🔓 Public route: auth/register');
    return this.proxyService.forwardRequest(req, res);
  }

  // Ruta para health check también debe ser pública
  @All('health')
  @Public()
  async health(@Req() req: Request, @Res() res: Response) {
    console.log('🔓 Public route: health');
    return this.proxyService.forwardRequest(req, res);
  }

  @All('artworks/images/*path') // Updated wildcard syntax
  @Public()
  @Throttle({ default: { limit: 50, ttl: 60 } })
  async artworkImages(@Req() req: Request, @Res() res: Response) {
    console.log('🖼️ Image request via API Gateway (fallback):', req.path);
    return this.proxyService.forwardRequest(req, res);
  }
  @All('artworks/public')
  @Public()
  async publicArtworks(@Req() req: Request, @Res() res: Response) {
    console.log('🎨 Public artworks request');
    return this.proxyService.forwardRequest(req, res);
  }

  @All('artworks/public/*path') // Updated wildcard syntax
  @Public()
  async publicArtworksWithPath(@Req() req: Request, @Res() res: Response) {
    console.log('🎨 Public artworks request with path:', req.path);
    return this.proxyService.forwardRequest(req, res);
  }

  // ======================
  // RUTAS ESPECÍFICAS DE ARTWORKS
  // ======================

  @All('artworks/*id/upload') // Updated wildcard syntax
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async uploadArtwork(@Req() req: Request, @Res() res: Response) {
    console.log('📤 Artwork upload:', req.params);
    return this.proxyService.forwardRequest(req, res);
  }

  @All('artworks/*id') // Updated wildcard syntax
  async artworkById(@Req() req: Request, @Res() res: Response) {
    console.log('🎨 Artwork by ID:', req.params);
    return this.proxyService.forwardRequest(req, res);
  }

  // ======================
  // OTRAS RUTAS ESPECÍFICAS
  // ======================

  @All('profiles/*path') // Updated wildcard syntax
  async profiles(@Req() req: Request, @Res() res: Response) {
    console.log('👤 Profiles request:', req.path);
    return this.proxyService.forwardRequest(req, res);
  }

  @All('transactions/*path') // Updated wildcard syntax
  async transactions(@Req() req: Request, @Res() res: Response) {
    console.log('💳 Transactions request:', req.path);
    return this.proxyService.forwardRequest(req, res);
  }

  @All('payments/*path') // Updated wildcard syntax
  async payments(@Req() req: Request, @Res() res: Response) {
    console.log('💰 Payments request:', req.path);
    return this.proxyService.forwardRequest(req, res);
  }

  @All('auth/*path') // Updated wildcard syntax
  @Public()
  async authRoutes(@Req() req: Request, @Res() res: Response) {
    console.log('🔐 Auth request:', req.path);
    return this.proxyService.forwardRequest(req, res);
  }

  // IMPORTANTE: Esta ruta catch-all debe ir AL FINAL
  // Todas las demás rutas (protegidas por el guard global)
  @All('*')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async proxyRequest(@Req() req: Request, @Res() res: Response) {
    console.log('🔒 Protected route:', req.path);
    return this.proxyService.forwardRequest(req, res);
  }
}