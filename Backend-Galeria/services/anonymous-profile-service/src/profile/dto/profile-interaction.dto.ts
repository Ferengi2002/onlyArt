import { IsString, IsEnum, IsOptional, MaxLength } from 'class-validator';
import { InteractionType } from '../entities/profile-interaction.entity';

export class CreateInteractionDto {
  @IsString()
  profileId: string;

  @IsEnum(InteractionType)
  type: InteractionType;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  content?: string;
}