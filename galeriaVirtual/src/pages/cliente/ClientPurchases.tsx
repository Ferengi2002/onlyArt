import { useEffect, useState } from 'react';
import { usePurchased } from '../../context/PurchasedContext';
import ClientNavbar from '../../components/cliente/ClientNavbar';
import { X } from 'lucide-react';

const IMAGE_BASE = import.meta.env.VITE_IMAGE_URL;

function normalizeUrl(u?: string): string {
    if (!u || u === 'undefined') return '/placeholder-artwork.webp';
    if (u.startsWith('http://') || u.startsWith('https://')) return u;
    if (u.includes('/public/')) {
        return u.startsWith('/') ? `${IMAGE_BASE}${u}` : `${IMAGE_BASE}/${u}`;
    }
    if (u.startsWith('/')) {
        return `${IMAGE_BASE}/public${u}`;
    }
    return `${IMAGE_BASE}/public/${u}`;
}

function buildImageUrl(filename: string, type: 'original' | 'watermarked' | 'preview' = 'original'): string {
    if (!filename || filename === 'undefined') return '/placeholder-artwork.webp';
    if (filename.startsWith('http://') || filename.startsWith('https://')) return filename;
    const baseId = filename.replace(/\.(jpg|jpeg|png|webp)$/i, '').replace(/_(original|watermarked|preview)$/, '');
    return `${IMAGE_BASE}/public/${baseId}_${type}.webp`;
}

export default function ClientPurchases() {
    const { purchased } = usePurchased();
    const [open, setOpen] = useState<string | null>(null);
    const selected = purchased.find((obra) => obra.id === open);
    const isProduction = import.meta.env.PROD;

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(null);
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, []);

    useEffect(() => {
        setOpen(null);
    }, [purchased]);

    useEffect(() => {
        if (!isProduction) return;

        const blurScreen = () => {
            document.body.style.filter = 'blur(10px)';
        };
        const unblurScreen = () => {
            document.body.style.filter = '';
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            const keysToBlock = ['PrintScreen', 'Control', 'Meta', 'Alt', 'Shift'];
            if (keysToBlock.includes(e.key)) {
                blurScreen();
            }
        };

        const handleKeyUp = () => {
            unblurScreen();
        };

        const handleContextMenu = (e: MouseEvent) => {
            e.preventDefault();
        };

        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('keyup', handleKeyUp);
        document.addEventListener('contextmenu', handleContextMenu);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('keyup', handleKeyUp);
            document.removeEventListener('contextmenu', handleContextMenu);
        };
    }, [isProduction]);

    return (
        <div className="min-h-screen bg-white">
            <ClientNavbar />

            <div className="p-8">
                <h1 className="text-3xl font-serif font-bold mb-6">Mis obras adquiridas</h1>

                {purchased.length === 0 ? (
                    <p className="text-gray-600">
                        Aún no has comprado ninguna obra.{' '}
                        <a href="/cliente/dashboard" className="text-indigo-600 hover:underline">
                            Explora obras
                        </a>.
                    </p>
                ) : (
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {purchased.map((obra) => {
                            const previewUrl = buildImageUrl(obra.id, 'watermarked');

                            return (
                                <div
                                    key={obra.id}
                                    className="border rounded-lg overflow-hidden shadow hover:shadow-lg transition"
                                >
                                    <img
                                        src={previewUrl}
                                        alt={obra.title}
                                        className="w-full h-[300px] object-cover select-none pointer-events-none"
                                        draggable={false}
                                        onError={(e) => {
                                            (e.currentTarget as HTMLImageElement).src = '/placeholder-artwork.webp';
                                        }}
                                    />

                                    <div className="p-4">
                                        <h2 className="font-semibold text-lg">{obra.title}</h2>
                                        <p className="text-sm text-gray-800 mt-1 font-bold">${obra.price}</p>
                                        <button
                                            onClick={() => setOpen(obra.id)}
                                            className="mt-3 text-indigo-600 hover:underline text-sm"
                                        >
                                            Ver en pantalla completa
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
            {selected && (
                <div
                    className="fixed inset-0 bg-black z-50 flex items-center justify-center"
                    onClick={() => setOpen(null)}
                    onContextMenu={(e) => e.preventDefault()}
                >
                    <div
                        className="relative w-full h-full flex items-center justify-center"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            className="absolute top-4 right-4 text-white bg-black/60 rounded-full p-2 z-50 hover:bg-black/80 transition-colors"
                            onClick={() => setOpen(null)}
                        >
                            <X size={24} />
                        </button>

                        <img
                            src={buildImageUrl(selected.id, 'original')}
                            alt={selected.title}
                            className="w-full h-full object-contain select-none pointer-events-none"
                            draggable={false}
                            onError={(e) => {
                                const originalUrl = buildImageUrl(selected.id, 'original');
                                (e.currentTarget as HTMLImageElement).src = '/placeholder-artwork.webp';
                            }}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}