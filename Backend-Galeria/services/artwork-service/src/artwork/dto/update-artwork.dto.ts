import { PartialType } from '@nestjs/mapped-types';
import { CreateArtworkDto } from './create-artwork.dto';
import { IsEnum, IsOptional } from 'class-validator';
import { ArtworkStatus } from '../entities/artwork.entity';

export class UpdateArtworkDto extends PartialType(CreateArtworkDto) {
  @IsOptional()
  @IsEnum(ArtworkStatus)
  status?: ArtworkStatus;
}
