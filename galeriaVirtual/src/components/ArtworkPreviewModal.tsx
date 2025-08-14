import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface Props {
    title: string;
    artist: string;
    imageUrl: string;
    price?: number;
    onClose: () => void;
    isOwner?: boolean;
    forClient?: boolean;
    onAddToCart?: () => void;
    isUnlocked?: boolean;
}

export default function ArtworkPreviewModal({
    title,
    imageUrl,
    price,
    onClose,
    isOwner = false,
    isUnlocked = false,
    forClient = false,
    onAddToCart,
}: Props) {
    const [isLegitAccess, setIsLegitAccess] = useState(false);

    useEffect(() => {
        const legit = isOwner || isUnlocked;
        setIsLegitAccess(legit);
    }, [isOwner, isUnlocked]);
    useEffect(() => {
        let timeoutId: number | undefined;

        const handleKey = (e: KeyboardEvent) => {
            const blockedKeys = ['PrintScreen', 'Control', 'Alt', 'Meta', 'Shift'];
            if (blockedKeys.includes(e.key)) {
                document.body.style.filter = 'blur(8px)';

                // Limpiar timeout anterior si existe
                if (timeoutId !== undefined) {
                    clearTimeout(timeoutId);
                }

                // Crear nuevo timeout
                timeoutId = window.setTimeout(() => {
                    document.body.style.filter = '';
                    timeoutId = undefined;
                }, 1500);
            }
        };

        window.addEventListener('keydown', handleKey);

        return () => {
            window.removeEventListener('keydown', handleKey);

            if (timeoutId !== undefined) {
                clearTimeout(timeoutId);
            }
            document.body.style.filter = '';
        };
    }, []);

    function handleImgError(e: React.SyntheticEvent<HTMLImageElement>) {
        const img = e.currentTarget;
        if (!img.src.endsWith('/placeholder-artwork.webp')) {
            img.src = '/placeholder-artwork.webp';
        }
    }

    return (
        <div
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-50"
            onClick={onClose}
        >
            <div
                className="relative bg-white rounded shadow-lg"
                onClick={e => e.stopPropagation()}
                onContextMenu={e => e.preventDefault()}
            >

                <button
                    className="absolute top-2 right-2 text-white bg-black/60 rounded-full p-1"
                    onClick={onClose}
                >
                    <X size={18} />
                </button>

                <div className="relative">
                    <img
                        src={imageUrl}
                        alt={title}
                        className="w-[600px] h-[400px] object-cover pointer-events-none select-none"
                        draggable={false}
                        onError={handleImgError}
                    />
                    {!isLegitAccess && (
                        <>
                            <div className="absolute inset-0 bg-black/25 pointer-events-none" />
                            <div className="absolute inset-0 flex items-center justify-center text-white font-bold text-3xl pointer-events-none">
                                ONLY ART
                            </div>
                        </>
                    )}
                </div>


                <div className="p-4">
                    <h2 className="font-semibold text-lg">{title}</h2>
                    {price !== undefined && (
                        <p className="text-sm text-gray-600">Precio: ${price}</p>
                    )}
                </div>

                {forClient && onAddToCart && (
                    <div className="px-4 pb-4 flex justify-between gap-3">
                        <button
                            onClick={onAddToCart}
                            className="bg-indigo-600 text-white px-5 py-2 rounded hover:bg-indigo-700"
                        >
                            Añadir al carrito
                        </button>
                        <button
                            onClick={onClose}
                            className="text-gray-600 hover:underline"
                        >
                            Cancelar
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}