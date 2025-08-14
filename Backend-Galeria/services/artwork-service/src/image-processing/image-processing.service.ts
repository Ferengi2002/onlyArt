// services/artwork-service/src/image-processing/image-processing.service.ts
import { Injectable, Logger } from '@nestjs/common';
import * as sharp from 'sharp';
import * as path from 'path';
import * as fs from 'fs/promises';
import { VersionType } from '../artwork/entities/artwork-version.entity';

export interface ProcessingResult {
  type: VersionType;
  fileName: string;
  filePath: string;
  fileSize: number;
  width: number;
  height: number;
  mimeType: string;
  quality?: number;
  processingMetadata: any;
}

@Injectable()
export class ImageProcessingService {
  private readonly logger = new Logger(ImageProcessingService.name);
  private readonly uploadDir = process.env.UPLOAD_DIR || './uploads/artworks';
  private readonly processedDir = process.env.PROCESSED_DIR || './processed/artworks';

  constructor() {
    this.ensureDirectories();
  }

  private async ensureDirectories() {
    try {
      await fs.mkdir(this.uploadDir, { recursive: true });
      await fs.mkdir(this.processedDir, { recursive: true });
      this.logger.log('Upload directories created/verified');
    } catch (error) {
      this.logger.error('Failed to create directories:', error);
    }
  }

  /**
   * Procesa una imagen subida y genera todas las versiones necesarias
   */
  async processArtworkImage(
    filePath: string,
    artworkId: string,
    options: {
      generateWatermark?: boolean;
      generateThumbnail?: boolean;
      compressOriginal?: boolean;
    } = {}
  ): Promise<ProcessingResult[]> {
    this.logger.log(`Processing artwork image: ${filePath} for artwork: ${artworkId}`);
    
    const results: ProcessingResult[] = [];
    const startTime = Date.now();

    try {
      // Leer la imagen original
      const originalImage = sharp(filePath);
      const metadata = await originalImage.metadata();

      this.logger.log(`Original image metadata:`, {
        width: metadata.width,
        height: metadata.height,
        format: metadata.format,
        size: metadata.size,
      });

      // 1. Procesar imagen original (alta resolución)
      const originalResult = await this.processOriginalVersion(
        originalImage,
        artworkId,
        metadata,
        options.compressOriginal
      );
      results.push(originalResult);

      // 2. Generar versión con marca de agua
      if (options.generateWatermark !== false) {
        const watermarkedResult = await this.generateWatermarkedVersion(
          originalImage,
          artworkId,
          metadata
        );
        results.push(watermarkedResult);
      }

      // 3. Generar thumbnail
      if (options.generateThumbnail !== false) {
        const thumbnailResult = await this.generateThumbnail(
          originalImage,
          artworkId,
          metadata
        );
        results.push(thumbnailResult);
      }

      // 4. Generar versión preview
      const previewResult = await this.generatePreviewVersion(
        originalImage,
        artworkId,
        metadata
      );
      results.push(previewResult);

      const processingTime = Date.now() - startTime;
      this.logger.log(`Image processing completed in ${processingTime}ms`);

      return results;

    } catch (error) {
      this.logger.error('Error processing image:', error);
      throw new Error(`Failed to process image: ${error.message}`);
    }
  }

  /**
   * Procesa la versión original (alta resolución)
   */
  private async processOriginalVersion(
    image: sharp.Sharp,
    artworkId: string,
    metadata: sharp.Metadata,
    compress: boolean = false
  ): Promise<ProcessingResult> {
    const fileName = `${artworkId}_original.webp`;
    const outputPath = path.join(this.processedDir, fileName);

    const processedImage = image.clone();
    
    if (compress) {
      processedImage.webp({ quality: 95, effort: 6 });
    } else {
      processedImage.webp({ quality: 100, lossless: true });
    }

    await processedImage.toFile(outputPath);
    const stats = await fs.stat(outputPath);
    const processedMetadata = await sharp(outputPath).metadata();

    return {
      type: VersionType.ORIGINAL,
      fileName,
      filePath: outputPath,
      fileSize: stats.size,
      width: processedMetadata.width!,
      height: processedMetadata.height!,
      mimeType: 'image/webp',
      quality: compress ? 95 : 100,
      processingMetadata: {
        compressed: compress,
        originalFormat: metadata.format,
        compressionRatio: compress ? metadata.size! / stats.size : 1,
      },
    };
  }

  /**
   * Genera versión con marca de agua para vista pública
   */
  private async generateWatermarkedVersion(
    image: sharp.Sharp,
    artworkId: string,
    metadata: sharp.Metadata
  ): Promise<ProcessingResult> {
    const fileName = `${artworkId}_watermarked.webp`;
    const outputPath = path.join(this.processedDir, fileName);

    // Crear marca de agua
    const watermarkText = 'ANONYMOUS ART GALLERY';
    const watermarkSvg = this.createWatermarkSvg(
      watermarkText,
      metadata.width!,
      metadata.height!
    );

    // Aplicar marca de agua
    const processedImage = image
      .clone()
      .composite([
        {
          input: Buffer.from(watermarkSvg),
          gravity: 'center',
          blend: 'over',
        },
      ])
      .webp({ quality: 85, effort: 4 });

    await processedImage.toFile(outputPath);
    const stats = await fs.stat(outputPath);
    const processedMetadata = await sharp(outputPath).metadata();

    return {
      type: VersionType.WATERMARKED,
      fileName,
      filePath: outputPath,
      fileSize: stats.size,
      width: processedMetadata.width!,
      height: processedMetadata.height!,
      mimeType: 'image/webp',
      quality: 85,
      processingMetadata: {
        watermarkApplied: true,
        watermarkText,
        compressionRatio: metadata.size! / stats.size,
      },
    };
  }

  /**
   * Genera thumbnail para listings
   */
  private async generateThumbnail(
    image: sharp.Sharp,
    artworkId: string,
    metadata: sharp.Metadata
  ): Promise<ProcessingResult> {
    const fileName = `${artworkId}_thumbnail.webp`;
    const outputPath = path.join(this.processedDir, fileName);

    const processedImage = image
      .clone()
      .resize(300, 300, {
        fit: 'cover',
        position: 'center',
      })
      .webp({ quality: 80, effort: 4 });

    await processedImage.toFile(outputPath);
    const stats = await fs.stat(outputPath);
    const processedMetadata = await sharp(outputPath).metadata();

    return {
      type: VersionType.THUMBNAIL,
      fileName,
      filePath: outputPath,
      fileSize: stats.size,
      width: processedMetadata.width!,
      height: processedMetadata.height!,
      mimeType: 'image/webp',
      quality: 80,
      processingMetadata: {
        resized: true,
        originalDimensions: `${metadata.width}x${metadata.height}`,
        compressionRatio: metadata.size! / stats.size,
      },
    };
  }

  /**
   * Genera versión preview para vista detallada
   */
  private async generatePreviewVersion(
    image: sharp.Sharp,
    artworkId: string,
    metadata: sharp.Metadata
  ): Promise<ProcessingResult> {
    const fileName = `${artworkId}_preview.webp`;
    const outputPath = path.join(this.processedDir, fileName);

    // Calcular dimensiones para preview (máximo 1200px en el lado más largo)
    const maxDimension = 1200;
    let width = metadata.width!;
    let height = metadata.height!;

    if (width > height) {
      if (width > maxDimension) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      }
    } else {
      if (height > maxDimension) {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    const processedImage = image
      .clone()
      .resize(width, height, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 90, effort: 5 });

    await processedImage.toFile(outputPath);
    const stats = await fs.stat(outputPath);
    const processedMetadata = await sharp(outputPath).metadata();

    return {
      type: VersionType.PREVIEW,
      fileName,
      filePath: outputPath,
      fileSize: stats.size,
      width: processedMetadata.width!,
      height: processedMetadata.height!,
      mimeType: 'image/webp',
      quality: 90,
      processingMetadata: {
        resized: width !== metadata.width || height !== metadata.height,
        maxDimension,
        compressionRatio: metadata.size! / stats.size,
      },
    };
  }

  /**
   * Crea SVG para marca de agua con patrón repetitivo
   */
  private createWatermarkSvg(text: string, width: number, height: number): string {
    // Hacer la fuente más pequeña (3% del lado más largo en lugar de 6%)
    const fontSize = Math.max(width, height) * 0.03; 
    const opacity = 0.15; // Reducir opacidad para que sea más sutil
    
    // Calcular espaciado para repetir la marca de agua
    const spacing = fontSize * 8; // Espaciado entre marcas
    const patternWidth = spacing;
    const patternHeight = spacing;

    return `
      <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="watermark" 
                   patternUnits="userSpaceOnUse" 
                   width="${patternWidth}" 
                   height="${patternHeight}" 
                   patternTransform="rotate(-30)">
            <text x="${patternWidth / 2}" y="${patternHeight / 2}" 
                  font-family="Arial, sans-serif" 
                  font-size="${fontSize}" 
                  font-weight="600" 
                  fill="white" 
                  fill-opacity="${opacity}" 
                  text-anchor="middle" 
                  dominant-baseline="middle"
                  letter-spacing="2px">
              ${text}
            </text>
          </pattern>
          
          <!-- Patrón adicional con rotación diferente para mayor cobertura -->
          <pattern id="watermark2" 
                   patternUnits="userSpaceOnUse" 
                   width="${patternWidth * 1.5}" 
                   height="${patternHeight * 1.5}" 
                   patternTransform="rotate(30)">
            <text x="${(patternWidth * 1.5) / 2}" y="${(patternHeight * 1.5) / 2}" 
                  font-family="Arial, sans-serif" 
                  font-size="${fontSize * 0.8}" 
                  font-weight="400" 
                  fill="black" 
                  fill-opacity="${opacity * 0.7}" 
                  text-anchor="middle" 
                  dominant-baseline="middle"
                  letter-spacing="1px">
              ANONYMOUS
            </text>
          </pattern>
        </defs>
        
        <!-- Aplicar ambos patrones -->
        <rect width="100%" height="100%" fill="url(#watermark)" />
        <rect width="100%" height="100%" fill="url(#watermark2)" />
      </svg>
    `;
  }

  /**
   * Limpia archivos temporales
   */
  async cleanupTemporaryFiles(filePaths: string[]): Promise<void> {
    for (const filePath of filePaths) {
      try {
        await fs.unlink(filePath);
        this.logger.log(`Cleaned up temporary file: ${filePath}`);
      } catch (error) {
        this.logger.warn(`Failed to cleanup file ${filePath}:`, error.message);
      }
    }
  }
}