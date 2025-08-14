import { Injectable, HttpException, NotFoundException, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

export interface ArtworkInfo {
  id: string;
  title: string;
  price: number;
  authorReference: string;
  isForSale: boolean;
  status: string;
}

@Injectable()
export class ArtworkService {
  private readonly logger = new Logger(ArtworkService.name);
  private readonly artworkServiceUrl = process.env.ARTWORK_SERVICE_URL || 'http://localhost:3004';

  constructor(private readonly httpService: HttpService) {}

  async getArtworkInfo(artworkId: string): Promise<ArtworkInfo> {
    try {
      this.logger.log(`Fetching artwork info: ${artworkId}`);
      
      // CAMBIO: Usar endpoint interno que no requiere autenticación
      const internalUrl = `${this.artworkServiceUrl}/artworks/internal/${artworkId}`;
      
      this.logger.log(`Calling internal artwork endpoint: ${internalUrl}`);

      const response = await firstValueFrom(
        this.httpService.get(internalUrl, {
          timeout: 10000,
          headers: {
            'Content-Type': 'application/json',
          }
        })
      );

      const artwork = response.data;

      // DEBUGGING: Log completo de la obra
      this.logger.log(`Internal artwork data received:`, {
        id: artwork.id,
        title: artwork.title,
        status: artwork.status,
        isForSale: artwork.isForSale,
        price: artwork.price,
        authorReference: artwork.authorReference,
        isPublic: artwork.isPublic,
      });

      // Validar que la obra existe
      if (!artwork) {
        throw new NotFoundException(`Artwork ${artworkId} not found`);
      }

      // Validar que tenemos los campos necesarios
      if (!artwork.authorReference) {
        this.logger.error(`❌ Missing authorReference for artwork ${artworkId}`);
        throw new HttpException(`Artwork data incomplete - missing author information`, 400);
      }

      if (!artwork.status) {
        this.logger.error(`❌ Missing status for artwork ${artworkId}`);
        throw new HttpException(`Artwork data incomplete - missing status information`, 400);
      }

      // Validar que está a la venta
      if (!artwork.isForSale) {
        this.logger.error(`❌ Artwork ${artworkId} is not for sale (isForSale: ${artwork.isForSale})`);
        throw new HttpException(`Artwork "${artwork.title}" is not for sale`, 400);
      }

      // Validar que está publicada
      if (artwork.status !== 'published') {
        this.logger.error(`❌ Artwork ${artworkId} is not published (status: ${artwork.status})`);
        throw new HttpException(`Artwork "${artwork.title}" is not published yet. Current status: ${artwork.status}`, 400);
      }

      // Validar que es pública
      if (!artwork.isPublic) {
        this.logger.error(`❌ Artwork ${artworkId} is not public (isPublic: ${artwork.isPublic})`);
        throw new HttpException(`Artwork "${artwork.title}" is not public`, 400);
      }

      // Validar que tiene precio
      if (!artwork.price || parseFloat(artwork.price) <= 0) {
        this.logger.error(`❌ Artwork ${artworkId} has invalid price: ${artwork.price}`);
        throw new HttpException(`Artwork "${artwork.title}" has invalid price`, 400);
      }

      this.logger.log(`✅ Artwork ${artworkId} validation passed`);

      return {
        id: artwork.id,
        title: artwork.title,
        price: parseFloat(artwork.price),
        authorReference: artwork.authorReference,
        isForSale: artwork.isForSale,
        status: artwork.status,
      };

    } catch (error) {
      this.logger.error(`Failed to fetch artwork ${artworkId}:`, error.message);
      
      if (error.response?.status === 404) {
        throw new NotFoundException(`Artwork ${artworkId} not found`);
      }
      
      // Si es un error de validación que ya manejamos, re-lanzarlo
      if (error instanceof HttpException) {
        throw error;
      }
      
      throw new HttpException(
        `Failed to validate artwork: ${error.message}`,
        error.response?.status || 500
      );
    }
  }

  async getMultipleArtworks(artworkIds: string[]): Promise<ArtworkInfo[]> {
    const artworks: ArtworkInfo[] = [];
    
    for (const artworkId of artworkIds) {
      const artwork = await this.getArtworkInfo(artworkId);
      artworks.push(artwork);
    }
    
    return artworks;
  }

  /**
   * ✅ NUEVO: Marcar artworks como vendidos cuando se confirma la transacción
   */
  async markArtworksAsSold(artworkIds: string[]): Promise<void> {
    this.logger.log(`🎯 Marking ${artworkIds.length} artworks as sold`);

    for (const artworkId of artworkIds) {
      try {
        const soldUrl = `${this.artworkServiceUrl}/artworks/internal/${artworkId}/sold`;
        
        this.logger.log(`📤 Calling artwork sold endpoint: ${soldUrl}`);

        const response = await firstValueFrom(
          this.httpService.patch(soldUrl, {}, {
            timeout: 10000,
            headers: {
              'Content-Type': 'application/json',
            }
          })
        );

        this.logger.log(`✅ Successfully marked artwork ${artworkId} as sold`);

      } catch (error) {
        this.logger.error(`❌ Failed to mark artwork ${artworkId} as sold:`, error.message);
        
        // No fallar la transacción completa por esto, pero log crítico
        this.logger.error(`🚨 CRITICAL: Artwork ${artworkId} transaction completed but not marked as sold!`);
        
        // En un sistema de producción, esto debería ser una alerta/notificación
        // para que se pueda corregir manualmente
      }
    }
  }
}