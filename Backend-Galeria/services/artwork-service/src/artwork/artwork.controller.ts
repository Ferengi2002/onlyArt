// services/artwork-service/src/artwork/artwork.controller.ts
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Req,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Logger,
  ForbiddenException,
  NotFoundException,
  Res
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as sharp from 'sharp';
import { ArtworkService } from './artwork.service';
import { CreateArtworkDto } from './dto/create-artwork.dto';
import { UpdateArtworkDto } from './dto/update-artwork.dto';
import { ArtworkFilterDto } from './dto/artwork-filter.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../auth/user-role.enum';
import { Response } from 'express';
import { extname, join, resolve } from 'path'; // ← IMPORTAR path correctamente
import { existsSync } from 'fs'; // ← IMPORTAR fs correctamente

@Controller('artworks')
export class ArtworkController {
  private readonly logger = new Logger(ArtworkController.name);

  constructor(private readonly artworkService: ArtworkService) { }



  /**
   * Crear nueva obra (solo autores)
   */
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AUTHOR, UserRole.ADMIN)
  async create(@Body() createArtworkDto: CreateArtworkDto, @Req() req: any) {
    this.logger.log(`Creating artwork for user: ${req.user.id}`);
    return this.artworkService.create(createArtworkDto, req.user.id);
  }

  /**
   * Subir imagen para una obra
   */
  // services/artwork-service/src/artwork/artwork.controller.ts - Método uploadImage corregido

  @Post(':id/upload')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AUTHOR, UserRole.ADMIN)
  @UseInterceptors(FileInterceptor('image', {
    storage: diskStorage({
      destination: './uploads/temp',
      filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `artwork-${uniqueSuffix}${extname(file.originalname)}`);
      },
    }),
    fileFilter: (req, file, cb) => {
      if (!file.mimetype.match(/\/(jpg|jpeg|png|gif|webp)$/)) {
        return cb(new BadRequestException('Only image files are allowed!'), false);
      }
      cb(null, true);
    },
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB limit
    },
  }))
  async uploadImage(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: any, // MOVER AL FINAL - parámetro requerido
    @Query('generateWatermark') generateWatermark = 'true', // Dar valor por defecto
    @Query('generateThumbnail') generateThumbnail = 'true',  // Dar valor por defecto
    @Query('compressOriginal') compressOriginal = 'false',  // Dar valor por defecto
  ) {
    console.log('=== UPLOAD DEBUG ===');
    console.log('🎨 Upload request for artwork:', id);
    console.log('👤 User:', req.user?.id);
    console.log('📁 Content-Type:', req.headers['content-type']);
    console.log('📁 File received:', !!file);

    if (file) {
      console.log('📁 File details:', {
        originalname: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        path: file.path
      });
    } else {
      console.log('❌ No file in request');
    }
    console.log('==================');

    if (!file) {
      throw new BadRequestException('No image file provided');
    }

    try {
      // Obtener metadatos de la imagen
      const metadata = await sharp(file.path).metadata();

      const fileMetadata = {
        originalName: file.originalname,
        size: file.size,
        mimeType: file.mimetype,
        width: metadata.width!,
        height: metadata.height!,
      };

      const options = {
        generateWatermark: generateWatermark !== 'false',
        generateThumbnail: generateThumbnail !== 'false',
        compressOriginal: compressOriginal === 'true',
      };

      console.log('🎨 Processing options:', options);

      const versions = await this.artworkService.uploadImage(
        id,
        file.path,
        fileMetadata,
        req.user.id,
        options
      );

      return {
        message: 'Image uploaded and processed successfully',
        versions: versions.map(v => ({
          type: v.type,
          width: v.width,
          height: v.height,
          fileSize: v.fileSize,
          mimeType: v.mimeType,
        })),
      };

    } catch (error) {
      this.logger.error(`Failed to upload image for artwork ${id}:`, error);
      throw error;
    }
  }

  /**
   * Obtener mis obras (autor autenticado)
   */
  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AUTHOR, UserRole.ADMIN)
  async findMyArtworks(@Query() filters: ArtworkFilterDto, @Req() req: any) {
    this.logger.log(`Getting artworks for user: ${req.user.id}`);
    return this.artworkService.findMyArtworks(req.user.id, filters);
  }

  /**
   * Obtener estadísticas del autor
   */
  @Get('me/stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AUTHOR, UserRole.ADMIN)
  async getMyStats(@Req() req: any) {
    return this.artworkService.getAuthorStats(req.user.id);
  }

  /**
   * Buscar obras públicas (galería)
   */
  @Get('public')
  async findPublicArtworks(@Query() filters: ArtworkFilterDto) {
    this.logger.log('Getting public artworks with filters:', filters);
    return this.artworkService.findPublicArtworks(filters);
  }

  /**
   * Obtener obra específica
   */
  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: any) {
    const userReference = req.headers['x-user-id']; // Desde API Gateway
    this.logger.log(`Getting artwork ${id} for user: ${userReference || 'anonymous'}`);
    return this.artworkService.findOne(id, userReference);
  }

  /**
  * ✅ ENDPOINT: Obtener obras compradas por el usuario autenticado
  */
  @Get('purchased/me')
  @UseGuards(JwtAuthGuard)
  async getMyPurchasedArtworks(@Req() req: any, @Query() filters: any) {
    this.logger.log(`Getting purchased artworks for user: ${req.user.id}`);
    return this.artworkService.findPurchasedArtworks(req.user.id, filters);
  }

  /**
   * ✅ ENDPOINT: Obtener una obra específica comprada
   */
  @Get('purchased/:id')
  @UseGuards(JwtAuthGuard)
  async getPurchasedArtwork(@Param('id') artworkId: string, @Req() req: any) {
    this.logger.log(`Getting purchased artwork ${artworkId} for user: ${req.user.id}`);
    return this.artworkService.findPurchasedArtwork(artworkId, req.user.id);
  }

  /**
   * ✅ ENDPOINT: Verificar si el usuario puede acceder a una obra
   */
  @Get(':id/access-check')
  @UseGuards(JwtAuthGuard)
  async checkArtworkAccess(@Param('id') artworkId: string, @Req() req: any) {
    this.logger.log(`Checking access for artwork ${artworkId} by user: ${req.user.id}`);
    return this.artworkService.canUserAccessArtwork(artworkId, req.user.id);
  }

  /**
   * Actualizar obra (solo propietario)
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AUTHOR, UserRole.ADMIN)
  async update(
    @Param('id') id: string,
    @Body() updateArtworkDto: UpdateArtworkDto,
    @Req() req: any
  ) {
    this.logger.log(`Updating artwork ${id} by user: ${req.user.id}`);
    return this.artworkService.update(id, updateArtworkDto, req.user.id);
  }

  /**
   * Publicar obra (cambiar de draft a published)
   */
  @Patch(':id/publish')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AUTHOR, UserRole.ADMIN)
  async publish(@Param('id') id: string, @Req() req: any) {
    this.logger.log(`Publishing artwork ${id} by user: ${req.user.id}`);
    return this.artworkService.publish(id, req.user.id);
  }

  /**
   * Eliminar obra (solo propietario)
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.AUTHOR, UserRole.ADMIN)
  async remove(@Param('id') id: string, @Req() req: any) {
    this.logger.log(`Removing artwork ${id} by user: ${req.user.id}`);
    await this.artworkService.remove(id, req.user.id);
    return { message: 'Artwork removed successfully' };
  }

  // Endpoints internos para otros microservicios

  /**
   * Marcar obra como vendida (Transaction Service)
   */
  @Patch('internal/:id/sold')
  async markAsSold(@Param('id') id: string) {
    this.logger.log(`Marking artwork ${id} as sold (internal call)`);
    await this.artworkService.markAsSold(id);
    return { message: 'Artwork marked as sold' };
  }

  /**
   * Obtener estadísticas de autor (Profile Service)
   */
  @Get('internal/author/:authorReference/stats')
  async getAuthorStatsInternal(@Param('authorReference') authorReference: string) {
    return this.artworkService.getAuthorStats(authorReference);
  }

  @Get('internal/:id')
  async getArtworkInternal(@Param('id') id: string) {
    this.logger.log(`Internal request for artwork: ${id}`);

    const artwork = await this.artworkService.findOneInternal(id);

    // Retornar TODOS los campos para comunicación interna
    return {
      id: artwork.id,
      title: artwork.title,
      description: artwork.description,
      category: artwork.category,
      tags: artwork.tags,
      price: artwork.price,
      isForSale: artwork.isForSale,
      allowCommissions: artwork.allowCommissions,
      status: artwork.status,
      isPublic: artwork.isPublic,
      authorReference: artwork.authorReference,
      width: artwork.width,
      height: artwork.height,
      mimeType: artwork.mimeType,
      fileSize: artwork.fileSize,
      createdAt: artwork.createdAt,
      updatedAt: artwork.updatedAt,
    };
  }

  /**
     * Servir imágenes públicas (fallback - nginx debería manejar esto)
     * Solo se usa si nginx no está funcionando
     */
  @Get('images/:filename')
  async servePublicImage(
    @Param('filename') filename: string,
    @Res() res: Response
  ) {
    this.logger.log(`Serving image via artwork-service (fallback): ${filename}`);

    // ← SOLUCIÓN: Usar join correctamente
    const processedDir = process.env.PROCESSED_DIR || './processed/artworks';
    const imagePath = join(processedDir, filename);

    this.logger.debug(`Looking for image at: ${imagePath}`);

    // Verificar que el archivo existe
    if (!existsSync(imagePath)) {
      this.logger.warn(`Image not found: ${imagePath}`);
      throw new NotFoundException('Image not found');
    }

    // Solo permitir imágenes públicas (no originales)
    const isPublicImage = filename.includes('_watermarked.') ||
      filename.includes('_thumbnail.') ||
      filename.includes('_preview.');

    if (!isPublicImage) {
      this.logger.warn(`Access denied to non-public image: ${filename}`);
      throw new ForbiddenException('Access to original images requires authentication');
    }

    // Configurar headers
    const mimeType = this.getMimeType(filename);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cache-Control', 'public, max-age=86400'); // 24 horas
    res.setHeader('X-Served-By', 'artwork-service-fallback');

    this.logger.log(`Serving image: ${filename} (${mimeType})`);

    // ← SOLUCIÓN: Usar resolve para path absoluto
    return res.sendFile(resolve(imagePath));
  }

  /**
     * Servir imágenes originales (solo para compradores autenticados)
     */
  @Get('images/original/:filename')
  @UseGuards(JwtAuthGuard)
  async serveOriginalImage(
    @Param('filename') filename: string,
    @Req() req: any,
    @Res() res: Response
  ) {
    this.logger.log(`Original image request: ${filename} by user: ${req.user.id}`);

    // Extraer artwork ID del filename
    const artworkId = filename.split('_')[0];

    // Verificar que el usuario ha comprado la obra
    const hasAccess = await this.verifyPurchaseAccess(artworkId, req.user.id);

    if (!hasAccess) {
      throw new ForbiddenException('Purchase required to access original image');
    }

    // ← SOLUCIÓN: Usar join y resolve correctamente
    const processedDir = process.env.PROCESSED_DIR || './processed/artworks';
    const imagePath = join(processedDir, filename);

    if (!existsSync(imagePath)) {
      throw new NotFoundException('Original image not found');
    }

    // Headers para descarga
    const mimeType = this.getMimeType(filename);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Served-By', 'artwork-service-protected');

    return res.sendFile(resolve(imagePath));
  }

  /**
   * ✅ NUEVO: Endpoint de descarga para compradores autenticados
   */
  @Get('download/original/:filename')
  @UseGuards(JwtAuthGuard)
  async downloadOriginalImage(
    @Param('filename') filename: string,
    @Req() req: any,
    @Res() res: Response
  ) {
    this.logger.log(`Download request: ${filename} by user: ${req.user.id}`);

    // Extraer artwork ID del filename
    const artworkId = filename.split('_')[0];

    // Verificar que el usuario ha comprado la obra
    const hasAccess = await this.verifyPurchaseAccess(artworkId, req.user.id);

    if (!hasAccess) {
      throw new ForbiddenException('Purchase required to download original image');
    }

    // ← SOLUCIÓN: Usar join y resolve correctamente
    const processedDir = process.env.PROCESSED_DIR || './processed/artworks';
    const imagePath = join(processedDir, filename);

    if (!existsSync(imagePath)) {
      throw new NotFoundException('Original image not found');
    }

    // Headers para descarga forzada
    const mimeType = this.getMimeType(filename);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="purchased-${filename}"`);
    res.setHeader('X-Served-By', 'artwork-service-download');
    res.setHeader('X-Download-Type', 'purchased-original');

    this.logger.log(`✅ Serving original download: ${filename} to purchaser ${req.user.id}`);

    return res.sendFile(resolve(imagePath));
  }

  /**
     * Obtener mime type basado en la extensión
     */
  private getMimeType(filename: string): string {
    const ext = extname(filename).toLowerCase();
    switch (ext) {
      case '.webp': return 'image/webp';
      case '.jpg':
      case '.jpeg': return 'image/jpeg';
      case '.png': return 'image/png';
      case '.gif': return 'image/gif';
      case '.svg': return 'image/svg+xml';
      default: return 'application/octet-stream';
    }
  }

  private async verifyPurchaseAccess(artworkId: string, userId: string): Promise<boolean> {
    try {
      const accessInfo = await this.artworkService.canUserAccessArtwork(artworkId, userId);

      // ✅ TANTO EL AUTOR COMO EL COMPRADOR PUEDEN ACCEDER
      if (accessInfo.role === 'author') {
        this.logger.log(`✅ Author ${userId} accessing own original image for artwork ${artworkId}`);
        return true;
      }

      if (accessInfo.role === 'purchaser') {
        this.logger.log(`✅ Purchaser ${userId} accessing bought original image for artwork ${artworkId}`);
        return true;
      }

      this.logger.warn(`❌ User ${userId} denied access to original image for artwork ${artworkId} (role: ${accessInfo.role})`);
      return false;

    } catch (error) {
      this.logger.error(`Error verifying purchase access: ${error.message}`);
      return false;
    }
  }
}