import type { Artwork as ArtworkCardType } from '../components/ArtworkCard';

const API_URL = import.meta.env.VITE_API_URL;
export const API_ROOT = API_URL.replace(/\/api\/v\d+\/?$/, '');


export function apiAssetUrl(path?: string | null): string {
    if (!path) return '';
    if (/^https?:\/\//i.test(path)) return path;
    if (path.startsWith('/')) return `${API_ROOT}${path}`;
    return `${API_URL}/${path}`;
}

export type ArtworkFromApi = {
    id: string;
    title: string;
    price?: string | number;
    authorReference?: string;
    author?: { id?: string; username?: string } | null;
    username?: string;
    authorName?: string;
    versions?: Array<{
        type: string;
        filePath?: string | null;
    }>;
};

export type Profile = {
    id: string;
    username: string;
};

export type ArtworkCardData = ArtworkCardType;

function pickPath(versions: ArtworkFromApi['versions'], type: string): string {
    const v = versions?.find((v) => v.type === type && v.filePath);
    return v?.filePath ?? '';
}


export function mapRawArtworkToCard(
    raw: ArtworkFromApi,
    authorName?: string
): ArtworkCardData {
    const priceNum =
        typeof raw.price === 'string' ? parseFloat(raw.price) : Number(raw.price ?? 0);

    const artist =
        authorName ??
        raw.author?.username ??
        raw.authorName ??
        raw.username ??
        '—';

    const thumb =
        pickPath(raw.versions, 'thumbnail') ||
        pickPath(raw.versions, 'watermarked');

    const preview =
        pickPath(raw.versions, 'preview') ||
        pickPath(raw.versions, 'watermarked');

    const original = pickPath(raw.versions, 'original');

    return {
        id: raw.id,
        title: String(raw.title ?? '').trim(),
        artist: String(artist).trim(),
        thumbUrl: apiAssetUrl(thumb),
        previewUrl: apiAssetUrl(preview),
        imageUrl: apiAssetUrl(preview),
        originalUrl: apiAssetUrl(original),
        ownerUuid: raw.authorReference ?? '',
        price: priceNum,
        isUnlocked: false,
    };
}
