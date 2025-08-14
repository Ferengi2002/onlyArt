import { useState, useEffect } from 'react';
import { Eye, Save, Trash } from 'lucide-react';
import ArtistNavbar from '../../components/artist/ArtistNavbar';
import { useAuth } from '../../context/AuthContext';
import { useMyArtworks, type Artwork } from '../../hooks/useMyArtworks';
import artworkApi from '../../services/artworkApi';
import ArtworkPreviewModal from '../../components/ArtworkPreviewModal';
import toast from 'react-hot-toast';

const IMAGE_BASE = import.meta.env.VITE_IMAGE_URL;

type Draft = { title?: string; price?: string; description?: string };

function getOriginalImageUrl(artwork: Artwork): string {
    const cleanedBase = IMAGE_BASE.replace(/\/$/, '');
    return `${cleanedBase}/public/${artwork.id}_original.webp`;
}

function getOriginalPreviewUrl(artwork: Artwork): string {
    const cleanedBase = IMAGE_BASE.replace(/\/$/, '');
    return `${cleanedBase}/public/${artwork.id}_original.webp`;
}

export default function ArtistManageArtworks() {
    const { user } = useAuth();
    const { artworks, loading, refetch } = useMyArtworks(!!user);
    const [drafts, setDrafts] = useState<Record<string, Draft>>({});
    const [preview, setPreview] = useState<Artwork | null>(null);

    const updateDraft = (id: string, field: keyof Draft, value: string) =>
        setDrafts(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } }));

    const handleSave = async (art: Artwork) => {
        const draft = drafts[art.id] ?? {};
        if (!draft.title && !draft.price && !draft.description) return;

        try {
            await artworkApi.patch(art.id, {
                title: draft.title?.trim(),
                description: draft.description?.trim(),
                price: draft.price ? Number(draft.price) : undefined,
            });
            toast.success('Obra actualizada');
            setDrafts(prev => {
                const copy = { ...prev };
                delete copy[art.id];
                return copy;
            });
            await refetch();
        } catch (err) {
            toast.error('No se pudo guardar');
        }
    };

    const handleDelete = async (artworkId: string) => {
        const confirm = window.confirm('¿Estás seguro de que deseas eliminar esta obra? Esta acción no se puede deshacer.');
        if (!confirm) return;

        try {
            await artworkApi.delete(artworkId);
            toast.success('Obra eliminada');
            await refetch();
        } catch (err) {
            toast.error('Error al eliminar la obra');
        }
    };
    useEffect(() => {
        const isProduction = !window.location.hostname.includes('localhost');
        if (!isProduction) return;

        const OVERLAY_ID = '__artist_manage_protect__';
        let timeoutId: number | undefined;
        let intervalId: number | undefined;

        const createOverlay = () => {
            let overlay = document.getElementById(OVERLAY_ID);
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.id = OVERLAY_ID;
                overlay.style.cssText = `
                    position: fixed;
                    inset: 0;
                    z-index: 2147483647;
                    backdrop-filter: blur(10px);
                    background: rgba(0, 0, 0, 0.2);
                    pointer-events: none;
                    opacity: 1;
                    transition: opacity .2s ease;
                `;
                document.body.appendChild(overlay);
            }
        };

        const removeOverlay = () => {
            const overlay = document.getElementById(OVERLAY_ID);
            if (overlay?.parentNode) overlay.remove();
        };

        const triggerOverlay = (duration = 1500) => {
            createOverlay();
            clearTimeout(timeoutId);
            timeoutId = window.setTimeout(removeOverlay, duration);
            navigator.clipboard?.writeText('Contenido protegido por OnlyArt').catch(() => { });
        };

        const onKeyDown = (e: KeyboardEvent) => {
            const key = e.key.toLowerCase();
            const code = e.code.toLowerCase();
            const suspicious =
                (e.ctrlKey && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
                key === 'f12' || code === 'f12' ||
                (e.ctrlKey || e.metaKey) && ['s', 'u'].includes(key) ||
                (e.metaKey && e.shiftKey && ['3', '4', '5'].includes(key)) ||
                key === 'printscreen' || code === 'printscreen' || e.keyCode === 44;

            if (suspicious) {
                e.preventDefault();
                e.stopImmediatePropagation();
                triggerOverlay();
            }
        };

        const onContextMenu = (e: MouseEvent) => {
            e.preventDefault();
            triggerOverlay();
        };

        const onClipboard = (e: ClipboardEvent) => e.preventDefault();
        const onSelectStart = (e: Event) => e.preventDefault();
        const onDragStart = (e: DragEvent) => e.preventDefault();
        const onBlur = () => triggerOverlay(1000);
        const onVisibilityChange = () => {
            if (document.hidden) triggerOverlay(1000);
        };

        const detectDevTools = () => {
            try {
                const h = window.outerHeight - window.innerHeight;
                const w = window.outerWidth - window.innerWidth;
                if (h > 160 || w > 160) triggerOverlay(1000);
            } catch { }
        };

        document.addEventListener('contextmenu', onContextMenu, { passive: false });
        document.addEventListener('keydown', onKeyDown, { passive: false });
        document.addEventListener('selectstart', onSelectStart, { passive: false });
        document.addEventListener('copy', onClipboard, { passive: false });
        document.addEventListener('cut', onClipboard, { passive: false });
        document.addEventListener('paste', onClipboard, { passive: false });
        window.addEventListener('dragstart', onDragStart, { passive: false });
        window.addEventListener('blur', onBlur);
        document.addEventListener('visibilitychange', onVisibilityChange);
        intervalId = window.setInterval(detectDevTools, 300);

        return () => {
            clearInterval(intervalId);
            clearTimeout(timeoutId);
            removeOverlay();
            document.removeEventListener('contextmenu', onContextMenu);
            document.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('selectstart', onSelectStart);
            document.removeEventListener('copy', onClipboard);
            document.removeEventListener('cut', onClipboard);
            document.removeEventListener('paste', onClipboard);
            window.removeEventListener('dragstart', onDragStart);
            window.removeEventListener('blur', onBlur);
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };
    }, []);


    return (
        <div className="min-h-screen flex flex-col">
            <ArtistNavbar />

            <main className="flex-1 px-8 py-12 bg-gray-50">
                <h1 className="text-2xl font-bold mb-6 font-serif">Gestionar mis obras (Aún no se venden)</h1>

                {loading && (
                    <div className="text-center py-12">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto mb-4"></div>
                        <p className="text-gray-600">Cargando obras...</p>
                    </div>
                )}

                {!loading && artworks.length === 0 && (
                    <div className="text-center py-20">
                        <div className="text-4xl mb-4">🎨</div>
                        <h3 className="text-lg font-semibold text-gray-700 mb-2">
                            No tienes obras publicadas todavía
                        </h3>
                        <p className="text-gray-500">
                            Sube tu primera obra para comenzar a gestionarla aquí.
                        </p>
                    </div>
                )}

                {!loading && artworks.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {artworks.map(art => {
                            const d = drafts[art.id] ?? {};
                            const originalThumbUrl = getOriginalImageUrl(art);

                            return (
                                <div
                                    key={art.id}
                                    className="border rounded-lg bg-white shadow-sm hover:shadow-md transition-shadow p-4 flex flex-col"
                                >
                                    <div
                                        className="relative cursor-pointer group"
                                        onClick={() => setPreview(art)}
                                    >
                                        <img
                                            src={originalThumbUrl}
                                            alt={`Vista previa de ${art.title}`}
                                            className="w-full h-52 object-cover rounded select-none pointer-events-none group-hover:opacity-90 transition-opacity"
                                            draggable={false}
                                            onError={(e) => {
                                                (e.target as HTMLImageElement).src = '/placeholder-artwork.webp';
                                            }}
                                        />
                                        <div className="absolute top-2 right-2 bg-black/60 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Eye size={16} />
                                        </div>
                                        <div className="absolute bottom-2 left-2 bg-green-500/80 text-white px-2 py-1 rounded text-xs font-medium">
                                            Original
                                        </div>
                                    </div>

                                    <label className="text-xs font-medium text-gray-600 mt-4 mb-1">Título</label>
                                    <input
                                        type="text"
                                        value={d.title ?? art.title}
                                        onChange={e => updateDraft(art.id, 'title', e.target.value)}
                                        className="border border-gray-300 px-3 py-2 rounded text-sm mb-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                        placeholder="Título de la obra"
                                    />

                                    <label className="text-xs font-medium text-gray-600 mb-1">Precio (USD)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        step="0.01"
                                        value={d.price ?? art.price}
                                        onChange={e => updateDraft(art.id, 'price', e.target.value)}
                                        className="border border-gray-300 px-3 py-2 rounded text-sm mb-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                        placeholder="0.00"
                                    />

                                    <label className="text-xs font-medium text-gray-600 mb-1">Descripción</label>
                                    <textarea
                                        rows={3}
                                        value={d.description ?? art.description}
                                        onChange={e => updateDraft(art.id, 'description', e.target.value)}
                                        className="border border-gray-300 px-3 py-2 rounded text-sm resize-none mb-4 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                        placeholder="Describe tu obra..."
                                    />

                                    <div className="flex justify-between gap-2 mt-auto">
                                        <button
                                            onClick={() => handleSave(art)}
                                            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700 text-sm font-medium transition-colors"
                                            disabled={!d.title && !d.price && !d.description}
                                        >
                                            <Save size={14} /> Guardar
                                        </button>
                                        <button
                                            onClick={() => handleDelete(art.id)}
                                            className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 text-sm font-medium transition-colors"
                                        >
                                            <Trash size={14} /> Eliminar
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </main>

            {preview && (
                <ArtworkPreviewModal
                    title={preview.title}
                    artist={user!.username}
                    imageUrl={getOriginalPreviewUrl(preview)}
                    isOwner={true}
                    onClose={() => setPreview(null)}
                />
            )}
        </div>
    );
}
