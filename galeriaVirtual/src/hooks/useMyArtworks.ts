import { useEffect, useRef, useState } from 'react';
import artworkApi from '../services/artworkApi';
import { getBestImageUrl } from '../utils/getBestImageUrl';

export interface Artwork {
    id: string;
    title: string;
    description: string;
    price: number;
    purchases: number;
    ownerUuid: string;
    thumbUrl: string;
    previewUrl: string;
}

interface Version {
    id: string;
    type: 'thumbnail' | 'preview' | 'original';
    imageUrl: string;
}

interface ArtworkRaw {
    id: string;
    title: string;
    description?: string;
    price: string | number;
    downloadCount?: number;
    authorReference: string;
    versions: Version[];
}

export function useMyArtworks(enabled = true) {
    const [artworks, setArtworks] = useState<Artwork[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const isFetchingRef = useRef(false);

    const fetch = async () => {
        if (!enabled || isFetchingRef.current) return;

        try {
            isFetchingRef.current = true;
            setLoading(true);
            setError(null);

            const { data } = await artworkApi.my('published');

            const mapped: Artwork[] = (data.artworks as ArtworkRaw[])
                .filter((aw) => Array.isArray(aw.versions) && aw.versions.length > 0)
                .map((aw) => ({
                    id: aw.id,
                    title: aw.title,
                    description: aw.description ?? '',
                    price: Number(aw.price),
                    purchases: aw.downloadCount ?? 0,
                    ownerUuid: aw.authorReference,
                    thumbUrl: getBestImageUrl(aw.versions, ['thumbnail', 'preview']),
                    previewUrl: getBestImageUrl(aw.versions, ['preview', 'original']),
                }));

            setArtworks(mapped);
        } catch {
            setError('Error al obtener las obras.');
        } finally {
            setLoading(false);
            isFetchingRef.current = false;
        }
    };

    useEffect(() => {
        if (enabled) fetch();
    }, [enabled]);

    return { artworks, loading, error, refetch: fetch };
}
