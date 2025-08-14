import { Controller, Get, Param, Res, NotFoundException } from '@nestjs/common';
import { Response } from 'express';
import * as path from 'path';
import * as fs from 'fs';

@Controller('artworks/images/public')
export class PublicImageController {
    private readonly processedDir = process.env.PROCESSED_DIR || './processed/artworks';

    @Get(':filename')
    async getImage(@Param('filename') filename: string, @Res() res: Response) {
        const filePath = path.join(this.processedDir, filename);

        if (!fs.existsSync(filePath)) {
            throw new NotFoundException('Image not found');
        }

        return res.sendFile(path.resolve(filePath));
    }
}
