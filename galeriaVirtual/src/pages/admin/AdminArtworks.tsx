import { useEffect, useState } from 'react';
import AdminSidebar from '../../components/admin/AdminSidebar';
import ArtworkCard, { type Artwork } from '../../components/ArtworkCard';
import ArtworkPreviewModal from '../../components/ArtworkPreviewModal';
import { listPublicArtworks } from '../../services/adminApi';
import { mapRawArtworkToCard } from '../../utils/artworkMappers';

export default function AdminArtworks() {
    const [artworks, setArtworks] = useState<Artwork[]>([]);
    const [filter, setFilter] = useState<string>('todos');
    const [selected, setSelected] = useState<Artwork | null>(null);
    const [err, setErr] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const isProduction = !window.location.hostname.includes('localhost');

    useEffect(() => {
        if (!isProduction) return;

        const OVERLAY_ID = '__admin_protect_overlay__';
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
                    backdrop-filter: blur(12px);
                    background: rgba(0, 0, 0, 0.3);
                    pointer-events: none;
                    transition: opacity 0.2s ease;
                    opacity: 1;
                `;
                document.body.appendChild(overlay);
            }
        };

        const removeOverlay = () => {
            const overlay = document.getElementById(OVERLAY_ID);
            if (overlay && overlay.parentNode) {
                overlay.parentNode.removeChild(overlay);
            }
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

        const onSelectStart = (e: Event) => e.preventDefault();
        const onClipboard = (e: ClipboardEvent) => e.preventDefault();
        const onDragStart = (e: DragEvent) => e.preventDefault();
        const onBlur = () => triggerOverlay(1000);
        const onVisibilityChange = () => {
            if (document.hidden) triggerOverlay(1000);
        };

        const detectDevTools = () => {
            const h = window.outerHeight - window.innerHeight;
            const w = window.outerWidth - window.innerWidth;
            if (h > 160 || w > 160) {
                triggerOverlay(1000);
            }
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
    }, [isProduction]);

    useEffect(() => {
        let alive = true;

        (async () => {
            try {
                const data = await listPublicArtworks(100);
                const mapped = (data?.artworks ?? []).map((raw: any) =>
                    mapRawArtworkToCard(raw)
                );
                if (!alive) return;
                setArtworks(mapped);
            } catch (e: any) {
                if (!alive) return;
                setErr(e?.message || 'Error cargando obras.');
            } finally {
                if (alive) setLoading(false);
            }
        })();

        return () => {
            alive = false;
        };
    }, []);

    const artistNames = [...new Set(artworks.map((a) => a.artist))];
    const shown = filter === 'todos' ? artworks : artworks.filter((a) => a.artist === filter);

    return (
        <div className="flex min-h-screen">
            <AdminSidebar />

            <main className="flex-1 p-8 bg-gray-50">
                <div className="flex justify-between items-center mb-6">
                    <h1 className="text-2xl font-bold font-serif">Obras publicadas</h1>
                    <select
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        className="border rounded text-sm px-3 py-1"
                    >
                        <option value="todos">Todos los artistas</option>
                        {artistNames.map((name) => (
                            <option key={name}>{name}</option>
                        ))}
                    </select>
                </div>

                {loading && <p className="text-gray-500 mb-4">Cargando...</p>}
                {err && <p className="text-red-600 mb-4">{err}</p>}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {shown.map((a) => (
                        <ArtworkCard
                            key={a.id}
                            art={a}
                            onOpen={() => setSelected(a)}
                            forceUnblur
                        />
                    ))}
                </div>

                {selected && (
                    <ArtworkPreviewModal
                        title={selected.title}
                        artist={selected.artist}
                        imageUrl={selected.previewUrl}
                        onClose={() => setSelected(null)}
                        forClient={false}
                        isUnlocked={false}
                    />
                )}
            </main>
        </div>
    );
}
