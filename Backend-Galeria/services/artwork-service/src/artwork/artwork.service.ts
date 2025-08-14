import { Injectable, NotFoundException, ForbiddenException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, ILike, Between, In } from 'typeorm';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { Artwork, ArtworkStatus } from './entities/artwork.entity';
import { ArtworkVersion, VersionType } from './entities/artwork-version.entity';
import { CreateArtworkDto } from './dto/create-artwork.dto';
import { UpdateArtworkDto } from './dto/update-artwork.dto';
import { ArtworkFilterDto } from './dto/artwork-filter.dto';
import { ImageProcessingService } from '../image-processing/image-processing.service';

@Injectable()
export class ArtworkService {
  private readonly logger = new Logger(ArtworkService.name);
  private readonly transactionServiceUrl = process.env.TRANSACTION_SERVICE_URL || 'http://localhost:3005';

  constructor(
    @InjectRepository(Artwork)
    private readonly artworkRepository: Repository<Artwork>,
    @InjectRepository(ArtworkVersion)
    private readonly versionRepository: Repository<ArtworkVersion>,
    private readonly imageProcessingService: ImageProcessingService,
    private readonly httpService: HttpService,
  ) { }

  /**
   * Crear una nueva obra de arte
   */
  async create(createArtworkDto: CreateArtworkDto, authorReference: string): Promise<Artwork> {
    this.logger.log(`Creating artwork for author: ${authorReference}`);

    // Validar que el precio sea requerido si está a la venta
    if (createArtworkDto.isForSale && !createArtworkDto.price) {
      throw new BadRequestException('Price is required when artwork is for sale');
    }

    // Crear la obra
    const artwork = this.artworkRepository.create({
      ...createArtworkDto,
      authorReference,
      status: ArtworkStatus.DRAFT, // Siempre inicia como draft
    });

    const savedArtwork = await this.artworkRepository.save(artwork);

    this.logger.log(`Artwork created with ID: ${savedArtwork.id}`);
    return savedArtwork;
  }

  /**
   * Subir y procesar imagen para una obra
   */
  async uploadImage(
    artworkId: string,
    filePath: string,
    fileMetadata: {
      originalName: string;
      size: number;
      mimeType: string;
      width: number;
      height: number;
    },
    authorReference: string,
    options: {
      generateWatermark?: boolean;
      generateThumbnail?: boolean;
      compressOriginal?: boolean;
    } = {}
  ): Promise<ArtworkVersion[]> {
    // Verificar que la obra existe y pertenece al usuario
    const artwork = await this.findByIdAndAuthor(artworkId, authorReference);

    this.logger.log(`Processing image for artwork: ${artworkId}`);

    try {
      // Procesar la imagen
      const processingResults = await this.imageProcessingService.processArtworkImage(
        filePath,
        artworkId,
        options
      );

      // Crear versiones en la base de datos
      const versions: ArtworkVersion[] = [];

      for (const result of processingResults) {
        const version = this.versionRepository.create({
          artworkId,
          type: result.type,
          fileName: result.fileName,
          filePath: result.filePath,
          fileSize: result.fileSize,
          width: result.width,
          height: result.height,
          mimeType: result.mimeType,
          quality: result.quality,
          processingMetadata: result.processingMetadata,
          accessLevel: this.getAccessLevel(result.type),
        });

        const savedVersion = await this.versionRepository.save(version);
        versions.push(savedVersion);
      }

      // Actualizar metadatos de la obra principal
      await this.artworkRepository.update(artworkId, {
        originalFileName: fileMetadata.originalName,
        fileSize: fileMetadata.size,
        mimeType: fileMetadata.mimeType,
        width: fileMetadata.width,
        height: fileMetadata.height,
        status: ArtworkStatus.DRAFT, // Mantener como draft hasta que el usuario publique
      });

      // Limpiar archivo temporal
      await this.imageProcessingService.cleanupTemporaryFiles([filePath]);

      this.logger.log(`Image processing completed for artwork: ${artworkId}, created ${versions.length} versions`);
      return versions;

    } catch (error) {
      this.logger.error(`Failed to process image for artwork ${artworkId}:`, error);
      // Limpiar archivo temporal en caso de error
      await this.imageProcessingService.cleanupTemporaryFiles([filePath]);
      throw new BadRequestException(`Failed to process image: ${error.message}`);
    }
  }

  /**
   * Obtener todas las obras del usuario autenticado
   */
  async findMyArtworks(
    authorReference: string,
    filters: Partial<ArtworkFilterDto> = {}
  ): Promise<{ artworks: Artwork[]; total: number }> {
    const queryBuilder = this.artworkRepository.createQueryBuilder('artwork')
      .leftJoinAndSelect('artwork.versions', 'versions')
      .where('artwork.authorReference = :authorReference', { authorReference });

    // Aplicar filtros
    this.applyFilters(queryBuilder, filters, false); // false = no filtrar por público

    // Aplicar ordenamiento y paginación
    this.applyPaginationAndSorting(queryBuilder, filters);

    const [artworks, total] = await queryBuilder.getManyAndCount();

    this.logger.log(`Found ${artworks.length} artworks for author: ${authorReference}`);
    return { artworks, total };
  }

  /**
   * Buscar obras públicas (para la galería)
   */
  async findPublicArtworks(
    filters: ArtworkFilterDto
  ): Promise<{ artworks: any[]; total: number }> {
    const queryBuilder = this.artworkRepository.createQueryBuilder('artwork')
      .leftJoinAndSelect('artwork.versions', 'versions', 'versions.type IN (:...publicTypes)', {
        publicTypes: [VersionType.WATERMARKED, VersionType.THUMBNAIL, VersionType.PREVIEW]
      })
      .where('artwork.isPublic = true')
      .andWhere('artwork.status = :status', { status: ArtworkStatus.PUBLISHED });

    this.applyFilters(queryBuilder, filters, true);
    this.applyPaginationAndSorting(queryBuilder, filters);

    const [artworks, total] = await queryBuilder.getManyAndCount();

    if (artworks.length > 0) {
      const artworkIds = artworks.map(a => a.id);
      await this.artworkRepository.increment(
        { id: In(artworkIds) },
        'viewCount',
        1
      );
    }

    // ← CAMBIO: Usar generatePublicImageUrl para cada versión
    const publicArtworks = artworks.map(artwork => ({
      ...artwork.publicMetadata,
      versions: artwork.versions?.filter(v => v.isPubliclyAccessible).map(version => ({
        id: version.id,
        type: version.type,
        width: version.width,
        height: version.height,
        fileSize: version.fileSize,
        mimeType: version.mimeType,
        quality: version.quality,
        // ← USAR EL MÉTODO QUE YA CREASTE
        imageUrl: this.generatePublicImageUrl(version),
      })) || [],
    }));

    this.logger.log(`Found ${publicArtworks.length} public artworks with nginx URLs`);
    return { artworks: publicArtworks, total };
  }

  /**
   * Obtener una obra específica
   */
  async findOne(id: string, requestingUserReference?: string): Promise<any> {
    const queryBuilder = this.artworkRepository.createQueryBuilder('artwork')
      .leftJoinAndSelect('artwork.versions', 'versions')
      .where('artwork.id = :id', { id });

    const artwork = await queryBuilder.getOne();

    if (!artwork) {
      throw new NotFoundException('Artwork not found');
    }

    const isOwner = requestingUserReference === artwork.authorReference;

    // ✅ NUEVO: Verificar si es comprador (para artworks vendidos)
    const isPurchaser = requestingUserReference ?
      await this.verifyUserPurchasedArtwork(id, requestingUserReference) : false;

    // Permitir acceso si es propietario, comprador, o si está público y publicado
    const hasAccess = isOwner || isPurchaser ||
      (artwork.isPublic && artwork.status === ArtworkStatus.PUBLISHED);

    if (!hasAccess) {
      throw new NotFoundException('Artwork not found');
    }

    // Filtrar versiones según permisos
    let accessibleVersions = artwork.versions || [];

    if (!isOwner && !isPurchaser) {
      // Usuario público: solo versiones públicas
      accessibleVersions = accessibleVersions.filter(v => v.isPubliclyAccessible);

      // Incrementar view count solo para usuarios públicos
      await this.artworkRepository.increment({ id }, 'viewCount', 1);

      // Retornar metadatos públicos
      return {
        ...artwork.publicMetadata,
        versions: accessibleVersions.map(version => ({
          id: version.id,
          type: version.type,
          width: version.width,
          height: version.height,
          fileSize: version.fileSize,
          mimeType: version.mimeType,
          quality: version.quality,
          imageUrl: this.generatePublicImageUrl(version),
        })),
        userRole: 'public'
      };
    } else if (isPurchaser) {
      // ✅ COMPRADOR: Acceso completo incluyendo originales
      return {
        ...artwork,
        versions: accessibleVersions.map(version => ({
          id: version.id,
          type: version.type,
          width: version.width,
          height: version.height,
          fileSize: version.fileSize,
          mimeType: version.mimeType,
          quality: version.quality,
          imageUrl: version.type === 'original' ?
            this.generateOriginalImageUrl(version) :
            this.generatePublicImageUrl(version),
        })),
        userRole: 'purchaser',
        canDownloadOriginal: true,
      };
    } else {
      // ✅ PROPIETARIO: Todas las versiones
      return {
        ...artwork,
        versions: accessibleVersions.map(version => ({
          id: version.id,
          type: version.type,
          width: version.width,
          height: version.height,
          fileSize: version.fileSize,
          mimeType: version.mimeType,
          quality: version.quality,
          imageUrl: version.type === 'original' ?
            this.generateOriginalImageUrl(version) :
            this.generatePublicImageUrl(version),
        })),
        userRole: 'owner',
        isOwner: true,
        canDownloadOriginal: true,
      };
    }
  }

  /**
   * Actualizar una obra
   */
  async update(
    id: string,
    updateArtworkDto: UpdateArtworkDto,
    authorReference: string
  ): Promise<Artwork> {
    const artwork = await this.findByIdAndAuthor(id, authorReference);

    // Validaciones específicas
    if (updateArtworkDto.isForSale && !updateArtworkDto.price && !artwork.price) {
      throw new BadRequestException('Price is required when artwork is for sale');
    }

    // Validar cambio de estado
    if (updateArtworkDto.status && !this.isValidStatusTransition(artwork.status, updateArtworkDto.status)) {
      throw new BadRequestException(`Cannot change status from ${artwork.status} to ${updateArtworkDto.status}`);
    }

    Object.assign(artwork, updateArtworkDto);
    const updatedArtwork = await this.artworkRepository.save(artwork);

    this.logger.log(`Artwork ${id} updated by author: ${authorReference}`);
    return updatedArtwork;
  }

  /**
   * Eliminar una obra
   */
  async remove(id: string, authorReference: string): Promise<void> {
    const artwork = await this.findByIdAndAuthor(id, authorReference);

    // No permitir eliminar obras vendidas
    if (artwork.status === ArtworkStatus.SOLD) {
      throw new BadRequestException('Cannot delete sold artwork');
    }

    // Soft delete - cambiar estado a REMOVED
    await this.artworkRepository.update(id, {
      status: ArtworkStatus.REMOVED,
      isPublic: false
    });

    this.logger.log(`Artwork ${id} removed by author: ${authorReference}`);
  }

  /**
   * Publicar una obra (cambiar de DRAFT a PUBLISHED)
   */
  async publish(id: string, authorReference: string): Promise<Artwork> {
    const artwork = await this.findByIdAndAuthor(id, authorReference);

    if (artwork.status !== ArtworkStatus.DRAFT) {
      throw new BadRequestException('Only draft artworks can be published');
    }

    // Verificar que tenga al menos una imagen
    const hasImages = await this.versionRepository.count({
      where: { artworkId: id, isActive: true },
    });

    if (hasImages === 0) {
      throw new BadRequestException('Cannot publish artwork without images');
    }

    artwork.status = ArtworkStatus.PUBLISHED;
    const publishedArtwork = await this.artworkRepository.save(artwork);

    this.logger.log(`Artwork ${id} published by author: ${authorReference}`);
    return publishedArtwork;
  }

  /**
   * Marcar obra como vendida (usado por Transaction Service)
   */
  async markAsSold(id: string): Promise<void> {
    const artwork = await this.artworkRepository.findOne({ where: { id } });

    if (!artwork) {
      throw new NotFoundException('Artwork not found');
    }

    if (artwork.status !== ArtworkStatus.PUBLISHED) {
      throw new BadRequestException('Only published artworks can be sold');
    }

    await this.artworkRepository.update(id, {
      status: ArtworkStatus.SOLD,
      isForSale: false
    });

    this.logger.log(`Artwork ${id} marked as sold`);
  }

  /**
   * Obtener estadísticas del autor
   */
  async getAuthorStats(authorReference: string): Promise<any> {
    const stats = await this.artworkRepository
      .createQueryBuilder('artwork')
      .select([
        'COUNT(*) as totalArtworks',
        'COUNT(CASE WHEN status = :published THEN 1 END) as publishedArtworks',
        'COUNT(CASE WHEN status = :sold THEN 1 END) as soldArtworks',
        'SUM(viewCount) as totalViews',
        'SUM(likeCount) as totalLikes',
        'AVG(CASE WHEN price IS NOT NULL THEN price END) as averagePrice',
      ])
      .where('authorReference = :authorReference', { authorReference })
      .setParameter('published', ArtworkStatus.PUBLISHED)
      .setParameter('sold', ArtworkStatus.SOLD)
      .getRawOne();

    return {
      totalArtworks: parseInt(stats.totalartworks) || 0,
      publishedArtworks: parseInt(stats.publishedartworks) || 0,
      soldArtworks: parseInt(stats.soldartworks) || 0,
      totalViews: parseInt(stats.totalviews) || 0,
      totalLikes: parseInt(stats.totallikes) || 0,
      averagePrice: parseFloat(stats.averageprice) || 0,
    };
  }

  // Métodos privados de utilidad

  private async findByIdAndAuthor(id: string, authorReference: string): Promise<Artwork> {
    const artwork = await this.artworkRepository.findOne({
      where: { id, authorReference },
      relations: ['versions'],
    });

    if (!artwork) {
      throw new NotFoundException('Artwork not found or you do not have permission to access it');
    }

    return artwork;
  }

  private getAccessLevel(versionType: VersionType): string {
    switch (versionType) {
      case VersionType.ORIGINAL:
        return 'purchaser';
      case VersionType.WATERMARKED:
      case VersionType.THUMBNAIL:
      case VersionType.PREVIEW:
        return 'public';
      default:
        return 'public';
    }
  }

  private applyFilters(queryBuilder: any, filters: Partial<ArtworkFilterDto>, publicOnly: boolean = true): void {
    if (filters.search) {
      queryBuilder.andWhere(
        '(artwork.title ILIKE :search OR artwork.description ILIKE :search OR :search = ANY(artwork.tags))',
        { search: `%${filters.search}%` }
      );
    }

    if (filters.category) {
      queryBuilder.andWhere('artwork.category = :category', { category: filters.category });
    }

    if (filters.tags && filters.tags.length > 0) {
      queryBuilder.andWhere('artwork.tags && :tags', { tags: filters.tags });
    }

    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      if (filters.minPrice !== undefined && filters.maxPrice !== undefined) {
        queryBuilder.andWhere('artwork.price BETWEEN :minPrice AND :maxPrice', {
          minPrice: filters.minPrice,
          maxPrice: filters.maxPrice,
        });
      } else if (filters.minPrice !== undefined) {
        queryBuilder.andWhere('artwork.price >= :minPrice', { minPrice: filters.minPrice });
      } else if (filters.maxPrice !== undefined) {
        queryBuilder.andWhere('artwork.price <= :maxPrice', { maxPrice: filters.maxPrice });
      }
    }

    if (filters.isForSale !== undefined) {
      queryBuilder.andWhere('artwork.isForSale = :isForSale', { isForSale: filters.isForSale });
    }

    if (filters.allowCommissions !== undefined) {
      queryBuilder.andWhere('artwork.allowCommissions = :allowCommissions', {
        allowCommissions: filters.allowCommissions
      });
    }

    if (publicOnly) {
      queryBuilder.andWhere('artwork.isPublic = true');
      queryBuilder.andWhere('artwork.status = :status', { status: ArtworkStatus.PUBLISHED });
    } else if (filters.status) {
      queryBuilder.andWhere('artwork.status = :status', { status: filters.status });
    }
  }

  private applyPaginationAndSorting(queryBuilder: any, filters: Partial<ArtworkFilterDto>): void {
    const sortBy = filters.sortBy || 'createdAt';
    const sortOrder = filters.sortOrder || 'DESC';
    const limit = filters.limit || 20;
    const offset = filters.offset || 0;

    // Validar campo de ordenamiento
    const allowedSortFields = ['createdAt', 'updatedAt', 'title', 'price', 'viewCount', 'likeCount'];
    if (allowedSortFields.includes(sortBy)) {
      queryBuilder.orderBy(`artwork.${sortBy}`, sortOrder);
    } else {
      queryBuilder.orderBy('artwork.createdAt', 'DESC');
    }

    queryBuilder.limit(limit).offset(offset);
  }

  private isValidStatusTransition(current: ArtworkStatus, target: ArtworkStatus): boolean {
    const validTransitions: Record<ArtworkStatus, ArtworkStatus[]> = {
      [ArtworkStatus.DRAFT]: [ArtworkStatus.PUBLISHED, ArtworkStatus.REMOVED],
      [ArtworkStatus.PUBLISHED]: [ArtworkStatus.SOLD, ArtworkStatus.REMOVED],
      [ArtworkStatus.SOLD]: [], // No se puede cambiar una vez vendida
      [ArtworkStatus.REMOVED]: [ArtworkStatus.DRAFT], // Se puede restaurar como draft
    };

    return validTransitions[current]?.includes(target) || false;
  }

  /**
   * ✅ ACTUALIZADO: Verificar si un usuario compró un artwork
   */
  private async verifyUserPurchasedArtwork(artworkId: string, userReference: string): Promise<boolean> {
    try {
      this.logger.log(`🔍 Verifying purchase: artwork ${artworkId} by user ${userReference}`);

      // ✅ USAR ENDPOINT INTERNO DEL TRANSACTION SERVICE
      const verifyUrl = `${this.transactionServiceUrl}/transactions/internal/verify-purchase/${artworkId}/${userReference}`;

      this.logger.log(`Calling: ${verifyUrl}`);

      const response = await firstValueFrom(
        this.httpService.get(verifyUrl, {
          timeout: 10000,
          headers: {
            'Content-Type': 'application/json',
            'x-internal-token': process.env.INTERNAL_API_TOKEN || 'internal-artwork-service',
          }
        })
      );

      const result = response.data;

      if (result.hasPurchased) {
        this.logger.log(`✅ Purchase verified: user ${userReference} owns artwork ${artworkId}`);
        return true;
      } else {
        this.logger.log(`❌ Purchase not found: user ${userReference} does not own artwork ${artworkId}`);
        return false;
      }

    } catch (error) {
      this.logger.error(`Error verifying purchase: ${error.message}`);
      if (error.response?.status === 401) {
        this.logger.error(`🚨 AUTH ERROR: Check INTERNAL_API_TOKEN configuration`);
      }
      return false;
    }
  }

  /**
   * ✅ ACTUALIZADO: Obtener artworks comprados por un usuario
   */
  async findPurchasedArtworks(userReference: string, filters: any = {}): Promise<any> {
    this.logger.log(`Finding purchased artworks for user: ${userReference}`);

    try {
      // ✅ USAR ENDPOINT INTERNO DEL TRANSACTION SERVICE
      const purchasesUrl = `${this.transactionServiceUrl}/transactions/internal/purchases/${userReference}`;

      this.logger.log(`Calling: ${purchasesUrl}`);

      const response = await firstValueFrom(
        this.httpService.get(purchasesUrl, {
          timeout: 10000,
          headers: {
            'Content-Type': 'application/json',
            'x-internal-token': process.env.INTERNAL_API_TOKEN || 'internal-artwork-service',
          }
        })
      );

      const purchasesData = response.data;

      if (!purchasesData.purchases || purchasesData.purchases.length === 0) {
        return {
          artworks: [],
          total: 0,
          message: 'No purchased artworks found'
        };
      }

      // Extraer todos los artwork IDs comprados
      const artworkIds: string[] = [];
      purchasesData.purchases.forEach((purchase: any) => {
        purchase.artworks.forEach((artwork: any) => {
          artworkIds.push(artwork.artworkId);
        });
      });

      if (artworkIds.length === 0) {
        return {
          artworks: [],
          total: 0,
          message: 'No artworks found in purchases'
        };
      }

      // Obtener los artworks desde la base de datos
      const artworks = await this.artworkRepository.find({
        where: { id: In(artworkIds) },
        relations: ['versions'],
      });

      // Mapear con información de compra y acceso completo
      const purchasedArtworks = artworks.map(artwork => {
        // Encontrar la información de compra
        let purchaseInfo: any = null;
        for (const purchase of purchasesData.purchases) {
          const artworkPurchase = purchase.artworks.find((a: any) => a.artworkId === artwork.id);
          if (artworkPurchase) {
            purchaseInfo = {
              transactionId: purchase.transactionId,
              purchaseDate: purchase.purchaseDate,
              pricePaid: artworkPurchase.price
            };
            break;
          }
        }

        return {
          ...artwork,
          versions: artwork.versions?.map(version => ({
            id: version.id,
            type: version.type,
            width: version.width,
            height: version.height,
            fileSize: version.fileSize,
            mimeType: version.mimeType,
            quality: version.quality,
            // ✅ ACCESO COMPLETO PARA COMPRADORES
            imageUrl: version.type === 'original' ?
              this.generateOriginalImageUrl(version) :
              this.generatePublicImageUrl(version),
            downloadUrl: version.type === 'original' ?
              this.generateOriginalDownloadUrl(version) : null,
          })),
          purchaseInfo,
          userRole: 'purchaser', // ✅ Marcar como comprador
          canDownloadOriginal: true, // ✅ Puede descargar originales
        };
      });

      this.logger.log(`✅ Found ${purchasedArtworks.length} purchased artworks for user ${userReference}`);

      return {
        artworks: purchasedArtworks,
        total: purchasedArtworks.length,
        message: `Found ${purchasedArtworks.length} purchased artwork(s)`
      };

    } catch (error) {
      this.logger.error(`Error fetching purchased artworks: ${error.message}`);

      if (error.response?.status === 401) {
        this.logger.error(`🚨 AUTH ERROR: Cannot access transaction service - check INTERNAL_API_TOKEN`);
      }

      return {
        artworks: [],
        total: 0,
        error: error.message,
        message: 'Error fetching purchased artworks - please try again later'
      };
    }
  }

  /**
   * ✅ NUEVO: Obtener un artwork específico comprado por el usuario
   */
  async findPurchasedArtwork(artworkId: string, userReference: string): Promise<any> {
    this.logger.log(`Finding purchased artwork ${artworkId} for user: ${userReference}`);

    try {
      // Verificar que el usuario compró el artwork
      const hasPurchased = await this.verifyUserPurchasedArtwork(artworkId, userReference);

      if (!hasPurchased) {
        this.logger.warn(`User ${userReference} tried to access unpurchased artwork ${artworkId}`);
        throw new ForbiddenException('You have not purchased this artwork');
      }

      // Si compró, devolver acceso completo
      const artwork = await this.artworkRepository.findOne({
        where: { id: artworkId },
        relations: ['versions'],
      });

      if (!artwork) {
        throw new NotFoundException('Artwork not found');
      }

      // ✅ RETORNAR CON ACCESO COMPLETO PARA COMPRADOR
      return {
        ...artwork,
        versions: artwork.versions?.map(version => ({
          id: version.id,
          type: version.type,
          width: version.width,
          height: version.height,
          fileSize: version.fileSize,
          mimeType: version.mimeType,
          quality: version.quality,
          // ✅ ACCESO COMPLETO PARA COMPRADORES
          imageUrl: version.type === 'original' ?
            this.generateOriginalImageUrl(version) :
            this.generatePublicImageUrl(version),
          downloadUrl: version.type === 'original' ?
            this.generateOriginalDownloadUrl(version) : null,
        })),
        userRole: 'purchaser', // ✅ Marcar como comprador
        canDownloadOriginal: true, // ✅ Puede descargar originales
        accessLevel: 'full', // ✅ Acceso completo
      };

    } catch (error) {
      this.logger.error(`Error fetching purchased artwork: ${error.message}`);
      throw error;
    }
  }

  async canUserAccessArtwork(artworkId: string, userReference: string): Promise<{ canAccess: boolean, role: string, accessLevel: string }> {
    try {
      // Verificar si es el autor
      const artwork = await this.artworkRepository.findOne({
        where: { id: artworkId }
      });

      if (!artwork) {
        return { canAccess: false, role: 'none', accessLevel: 'none' };
      }

      // ✅ EL AUTOR SIEMPRE PUEDE ACCEDER A TODO
      if (artwork.authorReference === userReference) {
        this.logger.log(`✅ Author ${userReference} accessing own artwork ${artworkId}`);
        return {
          canAccess: true,
          role: 'author',
          accessLevel: 'full'
        };
      }

      // ✅ VERIFICAR SI ES COMPRADOR
      const hasPurchased = await this.verifyUserPurchasedArtwork(artworkId, userReference);

      if (hasPurchased) {
        this.logger.log(`✅ Purchaser ${userReference} accessing bought artwork ${artworkId}`);
        return {
          canAccess: true,
          role: 'purchaser',
          accessLevel: 'full'
        };
      }

      // ✅ ACCESO PÚBLICO (solo preview)
      if (artwork.status === ArtworkStatus.PUBLISHED && artwork.isForSale) {
        return {
          canAccess: true,
          role: 'public',
          accessLevel: 'preview'
        };
      }

      return { canAccess: false, role: 'none', accessLevel: 'none' };

    } catch (error) {
      this.logger.error(`Error checking artwork access: ${error.message}`);
      return { canAccess: false, role: 'none', accessLevel: 'none' };
    }
  }

  async findOneInternal(id: string): Promise<Artwork> {
    this.logger.log(`Internal lookup for artwork: ${id}`);

    const artwork = await this.artworkRepository.findOne({
      where: { id },
      relations: ['versions'],
    });

    if (!artwork) {
      throw new NotFoundException('Artwork not found');
    }

    this.logger.log(`Internal artwork data:`, {
      id: artwork.id,
      title: artwork.title,
      status: artwork.status,
      isForSale: artwork.isForSale,
      price: artwork.price,
      authorReference: artwork.authorReference,
      isPublic: artwork.isPublic,
    });

    return artwork;
  }

  private generatePublicImageUrl(version: any): string {
    // URL pública para previews
    return `${process.env.BASE_URL || 'http://localhost:3004'}/artworks/images/public/${version.filename}`;
  }


  /**
   * Generar URL para imagen original (protegida)
   */
  private generateOriginalImageUrl(version: any): string {
    // URL protegida para imágenes originales (requiere autenticación)
    return `${process.env.BASE_URL || 'http://localhost:3004'}/artworks/images/original/${version.filename}`;
  }



  private generateOriginalDownloadUrl(version: any): string {
    // URL de descarga para compradores autenticados
    return `${process.env.BASE_URL || 'http://localhost:3004'}/artworks/download/original/${version.filename}`;
  }

  

}