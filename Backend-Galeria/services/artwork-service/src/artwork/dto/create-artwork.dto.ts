import { IsString, IsEnum, IsArray, IsOptional, IsBoolean, IsNumber, Min, Max, MaxLength, MinLength } from 'class-validator';
import { ArtworkCategory } from '../entities/artwork.entity';

export class CreateArtworkDto {
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsEnum(ArtworkCategory)
  category: ArtworkCategory;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  tags?: string[];

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999.99)
  price?: number;

  @IsOptional()
  @IsBoolean()
  isForSale?: boolean = true;

  @IsOptional()
  @IsBoolean()
  allowCommissions?: boolean = false;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean = true;

  @IsOptional()
  @IsBoolean()
  isExplicit?: boolean = false;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  createdLocation?: string;

  // Este campo será establecido automáticamente desde el JWT
  authorReference?: string;
}