import { IsBoolean, IsOptional, IsArray, IsString, IsNumber, Min, Max } from 'class-validator';

export class UpdateSettingsDto {
  // Privacy settings
  @IsOptional()
  @IsBoolean()
  showArtistType?: boolean;

  @IsOptional()
  @IsBoolean()
  showPreferredStyles?: boolean;

  @IsOptional()
  @IsBoolean()
  showGeneralLocation?: boolean;

  @IsOptional()
  @IsBoolean()
  showTotalArtworks?: boolean;

  @IsOptional()
  @IsBoolean()
  showTotalSales?: boolean;

  @IsOptional()
  @IsBoolean()
  allowDirectMessages?: boolean;

  @IsOptional()
  @IsBoolean()
  allowCommissions?: boolean;

  // Notification preferences
  @IsOptional()
  @IsBoolean()
  notifyOnLike?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyOnComment?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyOnPurchase?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyOnCommissionRequest?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyOnProfileView?: boolean;

  // Content preferences
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  blockedUsers?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preferredLanguages?: string[];

  @IsOptional()
  @IsBoolean()
  showMatureContent?: boolean;

  @IsOptional()
  @IsBoolean()
  enableSearchIndexing?: boolean;

  // Interaction limits
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(1000)
  maxDailyMessages?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(50)
  maxSimultaneousCommissions?: number;
}