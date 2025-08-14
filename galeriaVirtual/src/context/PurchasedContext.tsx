import {
    createContext,
    useContext,
    useEffect,
    useState,
    useCallback,
} from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

export type PurchasedItem = {
    id: string;
    title: string;
    artist: string;
    imageUrl: string;
    price: number;
    previewUrl: string;
    originalUrl: string;
};

type PurchasedContextType = {
    purchased: PurchasedItem[];
    addPurchased: (item: PurchasedItem) => void;
    refresh: () => Promise<void>;
};

const PurchasedContext = createContext<PurchasedContextType | undefined>(undefined);

export const PurchasedProvider = ({ children }: { children: React.ReactNode }) => {
    const { token } = useAuth();
    const [purchased, setPurchased] = useState<PurchasedItem[]>([]);

    const addPurchased = (item: PurchasedItem) =>
        setPurchased((prev) =>
            prev.find((p) => p.id === item.id) ? prev : [...prev, item]
        );

    const sanitizeUrl = (url?: string): string => {
        if (!url || typeof url !== 'string') return '/placeholder-artwork.webp';
        if (url.includes('undefined')) return '/placeholder-artwork.webp';
        if (url.startsWith('http://') || url.startsWith('https://')) return url;
        return `/placeholder-artwork.webp`;
    };

    const sanitizeText = (text?: string): string => {
        if (!text || typeof text !== 'string') return '';
        return text.replace(/[<>]/g, '').trim();
    };

    const refresh = useCallback(async () => {
        if (!token) {
            throw new Error('Token no disponible');
            return;
        }

        try {
            const { data } = await api.get('/artworks/purchased/me');

            if (!data || !Array.isArray(data.artworks)) {
                throw new Error('Datos de compras inválidos');
                return;
            }

            const list: PurchasedItem[] = data.artworks.map((a: any) => {
                const previewVersion = a.versions?.find((v: any) => v.type === 'preview');
                const originalVersion = a.versions?.find((v: any) => v.type === 'original');

                const previewUrl = sanitizeUrl(previewVersion?.imageUrl);
                const originalUrl = sanitizeUrl(originalVersion?.imageUrl);

                return {
                    id: String(a.id),
                    title: sanitizeText(a.title || 'Obra sin título'),
                    artist: sanitizeText(a.authorReference || 'Anónimo'),
                    imageUrl: previewUrl,
                    previewUrl,
                    originalUrl,
                    price: Number(a.price || 0),
                };
            });

            setPurchased(list);
        } catch (error) {
            throw new Error('No se pudo refrescar compras');
        }
    }, [token]);

    useEffect(() => {
        if (!token) return;
        refresh();
    }, [token, refresh]);

    return (
        <PurchasedContext.Provider value={{ purchased, addPurchased, refresh }}>
            {children}
        </PurchasedContext.Provider>
    );
};

export const usePurchased = () => {
    const context = useContext(PurchasedContext);
    if (!context) {
        throw new Error('usePurchased mal');
    }
    return context;
};
