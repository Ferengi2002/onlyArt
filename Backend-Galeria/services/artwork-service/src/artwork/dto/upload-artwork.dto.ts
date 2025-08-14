import { IsString, IsOptional, IsBoolean } from 'class-validator';

export class UploadArtworkDto {
  @IsOptional()
  @IsString()
  artworkId?: string; // Para actualizar imagen de artwork existente

  @IsOptional()
  @IsBoolean()
  generateWatermark?: boolean = true;

  @IsOptional()
  @IsBoolean()
  generateThumbnail?: boolean = true;

  @IsOptional()
  @IsBoolean()
  compressOriginal?: boolean = false;
}