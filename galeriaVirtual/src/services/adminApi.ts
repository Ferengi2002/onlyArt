import { apiFetch } from './apiClient';

export type PlatformHealth = {
    status: string;
    service?: string;
    timestamp?: string;
    version?: string;
};

export type PlatformStats = {
    totalPublicArtworks: number;
    totalViews: number;
    topViewed?: { id: string; title: string; views: number } | null;
    trendingCategory?: string | null;
};

const safeId = (id: string): string => encodeURIComponent(id);

export async function getPlatformHealth(): Promise<PlatformHealth> {
    return apiFetch('/health', { auth: false });
}

export async function listPublicArtworks(
    limit = 100
): Promise<{ artworks: any[]; total?: number }> {
    const safeLimit = Math.min(Math.max(1, limit), 200);
    return apiFetch<{ artworks: any[]; total?: number }>(`/artworks/public?limit=${safeLimit}`);
}

export async function getPlatformStats(limit = 100): Promise<PlatformStats> {
    const data = await listPublicArtworks(limit);
    const arts = data.artworks ?? [];
    const totalViews = arts.reduce((acc, a) => acc + Number(a.viewCount ?? 0), 0);

    let topViewed: PlatformStats['topViewed'] = null;
    if (arts.length > 0) {
        const top = [...arts].sort((a, b) => Number(b.viewCount) - Number(a.viewCount))[0];
        topViewed = { id: top.id, title: top.title, views: Number(top.viewCount ?? 0) };
    }

    const counts: Record<string, number> = {};
    for (const a of arts) {
        const c = a.category ?? 'sin_categoria';
        counts[c] = (counts[c] || 0) + 1;
    }

    const trendingCategory =
        Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

    return {
        totalPublicArtworks: arts.length,
        totalViews,
        topViewed,
        trendingCategory,
    };
}

export async function getArtworkInternal(artworkId: string): Promise<any> {
    return apiFetch(`/artworks/internal/${safeId(artworkId)}`);
}

export async function markArtworkSold(artworkId: string): Promise<any> {
    return apiFetch(`/artworks/internal/${safeId(artworkId)}/sold`, { method: 'PATCH' });
}

export async function getAuthorStats(authorId: string): Promise<any> {
    return apiFetch(`/artworks/internal/author/${safeId(authorId)}/stats`);
}

export async function patchAuthorStats(authorId: string, payload: any): Promise<any> {
    return apiFetch(`/profiles/internal/${safeId(authorId)}/stats`, {
        method: 'PATCH',
        body: payload,
    });
}

export async function createProfile(payload: any): Promise<any> {
    return apiFetch('/profiles', { method: 'POST', body: payload });
}

export async function getMyProfile(): Promise<any> {
    return apiFetch('/profiles/me');
}

export async function getPaymentStatus(paymentId: string): Promise<any> {
    return apiFetch(`/payments/internal/${safeId(paymentId)}/status`);
}

export async function cancelTransaction(txId: string): Promise<any> {
    return apiFetch(`/transactions/${safeId(txId)}/cancel`, { method: 'POST' });
}

export async function getTransaction(txId: string): Promise<any> {
    return apiFetch(`/transactions/${safeId(txId)}`);
}

export async function listMyTransactions(): Promise<any> {
    return apiFetch('/transactions/me');
}

export async function listSalesTransactions(): Promise<any> {
    return apiFetch('/transactions/sales');
}

export type AdminUser = {
    uuid: string;
    username: string;
    email?: string;
    role: 'admin' | 'cliente' | 'artista';
};

export async function searchProfiles(q: string): Promise<any> {
    try {
        const cleanQuery = encodeURIComponent(q.trim().slice(0, 100));
        return apiFetch(`/profiles/search?q=${cleanQuery}`);
    } catch (err) {
        return null;
    }
}

export async function fetchAllUsers(): Promise<AdminUser[]> {
    const seeds = ['a', 'e', 'i', 'o', 'u'];
    const found = new Map<string, AdminUser>();

    for (const s of seeds) {
        const res = await searchProfiles(s);
        if (!res) continue;

        const profiles = Array.isArray(res) ? res : res.profiles ?? [];

        for (const p of profiles) {
            const id =
                p.id ??
                p.userReference ??
                p.profileId ??
                crypto.randomUUID();

            if (found.has(id)) continue;

            const role: AdminUser['role'] =
                p.artistType && typeof p.artistType === 'string' ? 'artista' : 'cliente';

            found.set(id, {
                uuid: id,
                username: (p.username ?? '(sin nombre)').toString().slice(0, 50),
                email: p.email?.toString().slice(0, 100),
                role,
            });
        }
    }
    return Array.from(found.values());
}
