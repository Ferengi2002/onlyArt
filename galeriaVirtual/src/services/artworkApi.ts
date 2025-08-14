
import api from './api';

const artworkApi = {
    publicFeed: (limit = 20) => {
        const safeLimit = Math.min(Math.max(limit, 1), 100);
        return api.get('/artworks/public', {
            params: { limit: safeLimit, sortBy: 'createdAt', sortOrder: 'DESC' },
        });
    },

    byId: (id: string) => {
        if (!id || typeof id !== 'string' || id.length < 10) {
            throw new Error('ID de obra inválido');
        }
        return api.get(`/artworks/${id}`);
    },

    my: (status: 'published' | 'draft' | '' = '') =>
        api.get(`/artworks/me${status ? `?status=${status}` : ''}`),

    patch: (
        id: string,
        body: Partial<{
            title: string;
            price: number;
            description: string;
            tags: string[];
            isForSale: boolean;
        }>
    ) => {
        if (!id || typeof id !== 'string') {
            throw new Error('ID de obra inválido');
        }

        const safeBody = {
            ...(body.title && { title: String(body.title).trim().replace(/[<>]/g, '') }),
            ...(body.price && { price: Number(body.price) }),
            ...(body.description && { description: String(body.description).trim() }),
            ...(body.tags && Array.isArray(body.tags) ? { tags: body.tags.slice(0, 10) } : {}),
            ...(typeof body.isForSale === 'boolean' ? { isForSale: body.isForSale } : {}),
        };

        return api.patch(`/artworks/${id}`, safeBody);
    },

    purchased: () => api.get('/artworks/purchased/me'),

    delete: (artworkId: string) => {
        if (!artworkId || typeof artworkId !== 'string') {
            throw new Error('ID inválido para eliminación');
        }

        return api.delete(`/artworks/${artworkId}`);
    }
};

export default artworkApi;
