import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ArtworkService } from './artwork.service';

@Module({
  imports: [HttpModule],
  providers: [ArtworkService],
  exports: [ArtworkService],
})
export class ArtworkModule {}