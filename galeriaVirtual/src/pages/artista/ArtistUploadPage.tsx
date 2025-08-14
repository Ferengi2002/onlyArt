import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import imageCompression from 'browser-image-compression';
import toast from 'react-hot-toast';
import ArtistNavbar from '../../components/artist/ArtistNavbar';
import api from '../../services/api';


const DEFAULT_CATEGORY = 'digital_art';
const DEFAULT_TAGS = ['abstract', 'modern'];

export default function ArtistUploadPage() {
    const navigate = useNavigate();

    const [image, setImage] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState('');
    const [title, setTitle] = useState('');
    const [price, setPrice] = useState('');
    const [description, setDescription] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const isProduction = !window.location.hostname.includes('localhost');
        if (!isProduction) return;

        const OVERLAY_ID = '__upload_protect__';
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


    const handleImageSelect = async (file: File) => {
        const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (!validTypes.includes(file.type)) {
            return setError('Solo se permiten imágenes JPEG, PNG o WEBP.');
        }

        if (file.size > 8 * 1024 * 1024) {
            return setError('La imagen no debe superar los 8MB.');
        }

        try {
            const compressed = await imageCompression(file, {
                maxSizeMB: 5,
                maxWidthOrHeight: 1600,
                useWebWorker: true,
                initialQuality: 0.9,
            });

            setImage(compressed);
            setPreviewUrl(URL.createObjectURL(compressed));
            setError('');
        } catch (err) {
            setError('Error al procesar la imagen.');
        }
    };

    const handleDrop = async (e: React.DragEvent | React.ChangeEvent<HTMLInputElement>) => {
        e.preventDefault();
        const file = 'dataTransfer' in e ? e.dataTransfer.files[0] : e.target.files?.[0] || null;
        if (file) await handleImageSelect(file);
    };

    const handleUpload = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!image || !title.trim() || !price || !description.trim()) {
            return setError('Todos los campos son obligatorios.');
        }

        setLoading(true);

        try {
            const { data: created } = await api.post('/artworks', {
                title,
                description,
                category: DEFAULT_CATEGORY,
                tags: DEFAULT_TAGS,
                price: parseFloat(price),
                isForSale: true,
                allowCommissions: false,
                isPublic: true,
                isExplicit: false,
                createdLocation: 'Ecuador',
            });

            const formData = new FormData();
            formData.append('image', image);
            formData.append('generateWatermark', 'true');
            formData.append('generateThumbnail', 'true');
            formData.append('compressOriginal', 'false');

            await api.post(`/artworks/${created.id}/upload`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            await api.patch(`/artworks/${created.id}/publish`);

            toast.success('¡Obra subida y publicada exitosamente!');
            setTimeout(() => navigate('/artista/dashboard'), 2000);
        } catch (err) {
            toast.error('No se pudo subir la obra.');
            setError('Hubo un error. Intenta nuevamente.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex flex-col bg-gray-50">
            <ArtistNavbar />

            <main className="flex-1 p-8 max-w-3xl mx-auto">
                <h1 className="text-3xl font-bold font-serif mb-6">Subir nueva obra</h1>

                <form onSubmit={handleUpload} className="bg-white p-6 rounded shadow border space-y-6">
                    <div
                        onDrop={handleDrop}
                        onDragOver={e => e.preventDefault()}
                        className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:bg-gray-100 transition"
                        onClick={() => document.getElementById('fileInput')?.click()}
                    >
                        {previewUrl ? (
                            <img
                                src={previewUrl}
                                alt="Vista previa"
                                className="max-h-64 mx-auto object-contain rounded"
                            />
                        ) : (
                            <p className="text-gray-600">Arrastra una imagen aquí o haz clic para seleccionar</p>
                        )}
                        <input
                            type="file"
                            id="fileInput"
                            accept="image/*"
                            onChange={e => e.target.files?.[0] && handleImageSelect(e.target.files[0])}
                            hidden
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block font-medium mb-1">Título</label>
                            <input
                                type="text"
                                value={title}
                                onChange={e => setTitle(e.target.value)}
                                required
                                className="w-full px-4 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                onCopy={e => e.preventDefault()}
                                onPaste={e => e.preventDefault()}
                                onContextMenu={e => e.preventDefault()}
                            />
                        </div>
                        <div>
                            <label className="block font-medium mb-1">Precio (USD)</label>
                            <input
                                type="number"
                                value={price}
                                onChange={e => setPrice(e.target.value)}
                                required
                                min={0}
                                step={0.01}
                                className="w-full px-4 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                                onCopy={e => e.preventDefault()}
                                onPaste={e => e.preventDefault()}
                                onContextMenu={e => e.preventDefault()}
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block font-medium mb-1">Descripción</label>
                        <textarea
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            required
                            rows={3}
                            className="w-full px-4 py-2 border rounded focus:ring-2 focus:ring-indigo-500"
                            onCopy={e => e.preventDefault()}
                            onPaste={e => e.preventDefault()}
                            onContextMenu={e => e.preventDefault()}
                        />
                    </div>
                    {error && <p className="text-red-600 text-sm">{error}</p>}
                    <button
                        type="submit"
                        disabled={loading}
                        className="bg-indigo-600 text-white px-6 py-2 rounded hover:bg-indigo-700 transition"
                    >
                        {loading ? 'Subiendo...' : 'Subir obra'}
                    </button>
                </form>
            </main>
        </div>
    );
}
