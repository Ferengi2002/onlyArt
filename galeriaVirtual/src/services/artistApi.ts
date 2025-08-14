import api from './api';
import type { UserInfo } from '../context/AuthContext';

export type ArtworkCard = {
    id: string;
    title: string;
    authorReference: string;
    price: number;
    versions: { type: 'thumbnail' | 'preview' | string; filePath: string }[];
};


export const fetchMyArtistProfile = async (user: UserInfo) => {
    if (!user?.uuid || typeof user.uuid !== 'string') {
        throw new Error('Usuario no válido');
    }

    try {
        const { data } = await api.get('profiles', {
            params: { userReference: user.uuid },
        });
        return data;
    } catch (error: any) {
        throw new Error('No se pudo obtener el perfil del artista.');
    }
};


const allowedSortFields = ['createdAt', 'viewCount'] as const;

export const fetchPublicArtworks = async (
    limit = 20,
    sortBy: 'createdAt' | 'viewCount' = 'createdAt'
): Promise<ArtworkCard[]> => {
    if (!allowedSortFields.includes(sortBy)) {
        throw new Error('Campo de ordenamiento inválido');
    }

    try {
        const { data } = await api.get<{ artworks: ArtworkCard[] }>('artworks/public', {
            params: { limit, sortBy, sortOrder: 'DESC' },
        });

        if (!Array.isArray(data.artworks)) {
            throw new Error('Respuesta inesperada del servidor');
        }

        return data.artworks;
    } catch (error: any) {
        throw new Error('No se pudieron cargar las obras públicas.');
    }
};
