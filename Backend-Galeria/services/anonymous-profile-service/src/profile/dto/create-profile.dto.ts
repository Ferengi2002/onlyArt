import { IsString, IsEnum, IsArray, IsOptional, MinLength, MaxLength, Matches, IsBoolean } from 'class-validator';
import { ArtistType } from '../entities/anonymous-profile.entity';

export class CreateProfileDto {
  @IsOptional()
  @IsString()
  userReference?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(20)
  @Matches(/^[a-zA-Z0-9_-]+$/, {
    message: 'Username can only contain letters, numbers, underscores and hyphens',
  })
  username: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  @IsOptional()
  @IsEnum(ArtistType)
  artistType?: ArtistType;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preferredStyles?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preferredMediums?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(100)
  generalLocation?: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}