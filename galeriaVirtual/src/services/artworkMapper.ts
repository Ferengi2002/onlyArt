import type { Artwork } from '../components/ArtworkCard';

type RawVersion = {
    type: string;
    filePath?: string | null;
};

type RawArtwork = {
    id: string;
    title: string;
    price?: string | number;
    authorReference?: string;
    author?: { id?: string; username?: string } | null;
    versions?: RawVersion[];
};


function pickPath(versions: RawVersion[] | undefined, t: string): string {
    const v = versions?.find((x) => x.type === t && x.filePath && typeof x.filePath === 'string');
    return v?.filePath?.trim() ?? '';
}


export function mapRawArtwork(raw: RawArtwork): Artwork {

    if (!raw.id || typeof raw.id !== 'string') throw new Error('ID inválido en obra');
    if (!raw.title || typeof raw.title !== 'string') throw new Error('Título inválido en obra');


    let priceNum = 0;
    if (typeof raw.price === 'string') {
        const parsed = parseFloat(raw.price);
        priceNum = isNaN(parsed) ? 0 : parsed;
    } else if (typeof raw.price === 'number') {
        priceNum = raw.price;
    }


    const artist = (
        raw.author?.username ??
        (raw as any).authorName ??
        (raw as any).username ??
        '—'
    )
        .toString()
        .trim()
        .replace(/[<>]/g, '');

    return {
        id: raw.id,
        title: raw.title.trim().replace(/[<>]/g, ''),
        artist,
        thumbUrl: pickPath(raw.versions, 'thumbnail') || pickPath(raw.versions, 'watermarked'),
        previewUrl: pickPath(raw.versions, 'preview') || pickPath(raw.versions, 'watermarked'),
        imageUrl: pickPath(raw.versions, 'watermarked'),
        originalUrl: pickPath(raw.versions, 'original'),
        ownerUuid: raw.authorReference ?? '',
        price: priceNum,
        isUnlocked: false, 
    };
}
