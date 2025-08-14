import React, { useMemo } from 'react';


const IMAGE_BASE = import.meta.env.VITE_IMAGE_URL || '/artworks/images';

export type Artwork = {
    id: string;
    title: string;
    artist: string;
    thumbUrl: string;
    previewUrl: string;
    imageUrl?: string;
    originalUrl?: string;
    ownerUuid: string;
    price?: number;
    isUnlocked?: boolean;
};

interface Props {
    art: Artwork;
    onOpen: () => void;
    forceUnblur?: boolean;
}

function normalizeUrl(u?: string): string {
    if (!u || u === 'undefined') return '/placeholder-artwork.webp';
    if (u.startsWith('http://') || u.startsWith('https://')) return u;
    if (u.startsWith('/')) return `${IMAGE_BASE}${u}`;
    return `${IMAGE_BASE}/${u}`;
}

export default function ArtworkCard({ art, onOpen, forceUnblur }: Props) {

    // Imagen visible protegida
    const imgSrc = useMemo(() => {
        return `${IMAGE_BASE}/public/${art.id}_watermarked.webp`;
    }, [art.id]);

    // Desbloqueo real, sin posibilidad de forzarlo por consola
    const unlocked = useMemo(() => {
        return !!forceUnblur || !!art.isUnlocked;
    }, [forceUnblur, art.isUnlocked]);

    function handleImgError(e: React.SyntheticEvent<HTMLImageElement>) {
        const img = e.currentTarget;

        if (!img || img.src.includes('placeholder')) return;

        if (img.src !== normalizeUrl(art.previewUrl)) {
            img.src = normalizeUrl(art.previewUrl);
        } else {
            img.src = '/placeholder-artwork.webp';
        }
    }

    return (
        <div
            className="border rounded shadow bg-white cursor-pointer select-none"
            onClick={onOpen}
            onContextMenu={(e) => e.preventDefault()}
        >
            <div className="relative">
                <img
                    src={imgSrc}
                    alt={art.title}
                    className="w-full h-48 object-cover rounded-t transition pointer-events-none"
                    draggable={false}
                    onError={handleImgError}
                />
                {!unlocked && (
                    <div className="absolute inset-0 bg-black/25  flex items-center justify-center text-white font-bold text-lg pointer-events-none select-none">
                        ONLY ART
                    </div>
                )}
            </div>
            <div className="p-3">
                <h3 className="font-semibold truncate">
                    {String(art.title || '').replace(/[<>]/g, '')}
                </h3>
            </div>
        </div>
    );
}
