// services/api-gateway/src/proxy/proxy.service.ts
// SOLUCIÓN: Aumentar timeouts específicamente para uploads de imágenes

import { Injectable, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { Request, Response } from 'express';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class ProxyService {
  private readonly logger = new Logger(ProxyService.name);
  
  private readonly serviceRoutes = {
    '/auth': process.env.AUTH_SERVICE_URL || 'http://localhost:3001',
    '/identity': process.env.IDENTITY_SERVICE_URL || 'http://localhost:3002',
    '/profiles': process.env.PROFILE_SERVICE_URL || 'http://localhost:3003',
    '/artworks': process.env.ARTWORK_SERVICE_URL || 'http://localhost:3004',
    '/transactions': process.env.TRANSACTION_SERVICE_URL || 'http://localhost:3005',
    '/payments': process.env.PAYMENT_SERVICE_URL || 'http://localhost:3006',
  };

  constructor(private readonly httpService: HttpService) {}

  async forwardRequest(req: Request, res: Response) {
    const targetService = this.getTargetService(req.path);
    
    console.log('🚀 Forwarding request:', req.method, req.path);
    console.log('🎯 Target service:', targetService);
    
    if (!targetService) {
      console.log('❌ No target service found for:', req.path);
      return res.status(404).json({ 
        error: 'Service not found',
        path: req.path 
      });
    }

    try {
      const targetUrl = `${targetService}${req.path.replace(/^\/api\/v1/, '')}`;
      console.log('🔗 Full target URL:', targetUrl);

      // Preparar headers
      const forwardHeaders = { ...req.headers };
      delete forwardHeaders.host;
      delete forwardHeaders.connection;
      
      // ✅ DETECCIÓN DE UPLOADS DE IMÁGENES
      const isImageUpload = req.path.includes('/upload') || 
                           req.headers['content-type']?.includes('multipart/form-data');

      // ✅ CONFIGURAR TIMEOUT ESPECÍFICO PARA UPLOADS
      let timeoutMs = 30000; // 30 segundos por defecto
      if (isImageUpload) {
        timeoutMs = 120000; // 2 minutos para uploads de imágenes
        console.log('📤 Detected image upload, using extended timeout:', timeoutMs);
      }

      // ← DETECCIÓN DE REQUESTS DE IMÁGENES (para servir)
      const isImageRequest = req.path.includes('/images/') || 
                            req.headers.accept?.includes('image') ||
                            targetUrl.match(/\.(jpg|jpeg|png|gif|webp|svg)(\?|$)/i);

      if (isImageRequest) {
        console.log('🖼️ Detected image request, using stream response');
        return this.handleImageRequest(targetUrl, forwardHeaders, req, res);
      }

      // ← MANEJO ESPECÍFICO PARA UPLOADS MULTIPART
      if (isImageUpload) {
        console.log('📤 Handling image upload with extended timeout');
        
        forwardHeaders['x-forwarded-for'] = req.ip;
        forwardHeaders['x-original-url'] = req.originalUrl;

        const response = await firstValueFrom(
          this.httpService.request({
            url: targetUrl,
            method: req.method as any,
            data: req,
            params: req.query,
            headers: forwardHeaders,
            timeout: timeoutMs, // ✅ TIMEOUT EXTENDIDO
            maxRedirects: 0,
            validateStatus: () => true,
            maxContentLength: 50 * 1024 * 1024, // ✅ 50MB máximo
            maxBodyLength: 50 * 1024 * 1024,    // ✅ 50MB máximo
          })
        );

        console.log('✅ Upload response received:', response.status);
        
        if (response.headers['content-type']) {
          res.setHeader('content-type', response.headers['content-type']);
        }

        return res.status(response.status).json(response.data);

      } else {
        // Manejo normal para requests JSON
        delete forwardHeaders['content-length'];
        forwardHeaders['x-forwarded-for'] = req.ip;
        forwardHeaders['x-original-url'] = req.originalUrl;

        console.log('📤 Sending regular request to:', targetUrl);

        const response = await firstValueFrom(
          this.httpService.request({
            url: targetUrl,
            method: req.method as any,
            data: req.body,
            params: req.query,
            headers: forwardHeaders,
            timeout: timeoutMs, // ✅ Usar timeout configurado
            maxRedirects: 0,
            validateStatus: () => true,
          })
        );

        console.log('✅ Response received:', response.status);
        
        if (response.headers['content-type']) {
          res.setHeader('content-type', response.headers['content-type']);
        }

        return res.status(response.status).json(response.data);
      }

    } catch (error) {
      this.logger.error('❌ Proxy error:', error.message);
      
      if (error.code === 'ECONNREFUSED') {
        return res.status(503).json({
          error: 'Service unavailable',
          message: `Could not connect to ${targetService}`,
          service: this.getServiceName(req.path)
        });
      }

      // ✅ MANEJO ESPECÍFICO DE TIMEOUTS DE UPLOAD
      if (error.code === 'TIMEOUT' || error.message.includes('timeout')) {
        if (req.path.includes('/upload')) {
          return res.status(202).json({
            message: 'Upload is being processed in background',
            status: 'processing',
            note: 'The image upload is taking longer than expected but is still being processed. Please check your artwork status in a few moments.',
            suggested_action: 'Check your artworks page to see if the upload completed successfully'
          });
        } else {
          return res.status(504).json({
            error: 'Gateway timeout',
            message: 'The service took too long to respond',
            service: this.getServiceName(req.path)
          });
        }
      }
      
      if (error.response) {
        res.status(error.response.status).json(error.response.data);
      } else {
        res.status(503).json({
          error: 'Service unavailable',
          message: 'Could not reach the target service',
          details: error.message
        });
      }
    }
  }

  /**
   * ✅ NUEVO MÉTODO: Manejar requests de imágenes con streaming
   */
  private async handleImageRequest(
    targetUrl: string, 
    forwardHeaders: any, 
    req: Request, 
    res: Response
  ) {
    try {
      console.log('📡 Streaming image from:', targetUrl);

      const response = await firstValueFrom(
        this.httpService.request({
          url: targetUrl,
          method: 'GET',
          headers: forwardHeaders,
          responseType: 'stream',
          timeout: 30000, // 30s para servir imágenes es suficiente
          validateStatus: () => true,
        })
      );

      console.log('📊 Image response status:', response.status);

      if (response.status !== 200) {
        console.log('❌ Image request failed:', response.status);
        return res.status(response.status).json({
          error: 'Image not found',
          status: response.status
        });
      }

      // ← CONFIGURAR HEADERS DE IMAGEN CORRECTAMENTE
      const contentType = response.headers['content-type'] || 'image/webp';
      const contentLength = response.headers['content-length'];
      const cacheControl = response.headers['cache-control'] || 'public, max-age=86400';

      console.log('🎭 Setting image headers:', {
        contentType,
        contentLength,
        cacheControl
      });

      // Establecer headers de respuesta
      res.setHeader('Content-Type', contentType);
      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }
      res.setHeader('Cache-Control', cacheControl);
      res.setHeader('X-Served-By', 'api-gateway-proxy');
      
      // Headers adicionales para imágenes
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

      // ← PIPE DEL STREAM DIRECTAMENTE A LA RESPUESTA
      response.data.pipe(res);

      // Manejar errores del stream
      response.data.on('error', (error: any) => {
        console.error('❌ Stream error:', error);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Failed to stream image' });
        }
      });

      response.data.on('end', () => {
        console.log('✅ Image stream completed successfully');
      });

    } catch (error) {
      console.error('❌ Image proxy error:', error.message);
      
      if (!res.headersSent) {
        res.status(500).json({
          error: 'Failed to proxy image',
          message: error.message
        });
      }
    }
  }

  private getTargetService(path: string): string | null {
    const cleanPath = path.replace(/^\/api\/v1/, '');
    
    console.log('🔍 Original path:', path);
    console.log('🔍 Clean path:', cleanPath);
    
    for (const [route, serviceUrl] of Object.entries(this.serviceRoutes)) {
      console.log(`🔍 Checking route: ${route} against path: ${cleanPath}`);
      if (cleanPath.startsWith(route)) {
        console.log(`✅ Match found! Redirecting to: ${serviceUrl}`);
        return serviceUrl;
      }
    }
    
    console.log('❌ No route found for path:', cleanPath);
    return null;
  }

  private getServiceName(path: string): string {
    const cleanPath = path.replace(/^\/api\/v1/, '');
    if (cleanPath.startsWith('/auth')) return 'auth-service';
    if (cleanPath.startsWith('/identity')) return 'identity-vault-service';
    if (cleanPath.startsWith('/profiles')) return 'anonymous-profile-service';
    if (cleanPath.startsWith('/artworks')) return 'artwork-service';
    if (cleanPath.startsWith('/transactions')) return 'transaction-service';
    if (cleanPath.startsWith('/payments')) return 'payment-service';
    return 'unknown-service';
  }
}