import { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ArtistNavbar from '../../components/artist/ArtistNavbar';
import { Link } from 'react-router-dom';
import { Upload, Settings, BarChart3 } from 'lucide-react';

export default function ArtistaDashboard() {
    const { user } = useAuth();
    const isProduction = !window.location.hostname.includes('localhost');

    useEffect(() => {
        if (!isProduction) return;

        const OVERLAY_ID = '__artist_dashboard_protect__';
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
                    z-index: 9999;
                    backdrop-filter: blur(10px);
                    background: rgba(0, 0, 0, 0.3);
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
    }, [isProduction]);

    return (
        <div className="min-h-screen flex flex-col">
            <ArtistNavbar />

            <main className="flex-1 bg-white">
                {/* Hero principal */}
                <section className="flex flex-col md:flex-row items-center justify-between px-8 py-20 gap-12">
                    <div className="flex-1">
                        <h1 className="text-4xl md:text-5xl font-serif font-bold mb-6 leading-tight">
                            Exhibe tu <span className="text-indigo-600">talento</span> y conserva tu esencia.
                        </h1>
                        <p className="text-neutral-700 text-lg max-w-xl mb-8">
                            Comparte obras únicas, observa a otros creadores y <strong>mantén tu anonimato</strong>.
                        </p>

                        <div className="flex flex-wrap gap-4">
                            <Link
                                to="/artista/upload"
                                className="inline-flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 font-medium transition-colors"
                            >
                                <Upload size={20} />
                                Subir nueva obra
                            </Link>
                            <Link
                                to="/artista/gestionar"
                                className="inline-flex items-center gap-2 border-2 border-indigo-600 text-indigo-600 px-6 py-3 rounded-lg hover:bg-indigo-50 font-medium transition-colors"
                            >
                                <Settings size={20} />
                                Gestionar obras
                            </Link>
                        </div>
                    </div>

                    <div className="flex-1">
                        <img
                            src="https://picsum.photos/seed/artistHero/600/400?grayscale&blur"
                            alt="Arte digital"
                            className="rounded-lg shadow-xl w-full h-auto select-none"
                            draggable={false}
                        />
                    </div>
                </section>

                {/* Sección Panel */}
                <section className="px-8 pb-20">
                    <h2 className="text-2xl font-serif font-bold text-center mb-12">
                        Panel de control de artista
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
                        <Link
                            to="/artista/upload"
                            className="group bg-gradient-to-br from-blue-50 to-indigo-100 p-8 rounded-xl border border-indigo-200 hover:shadow-lg transition-all duration-300 hover:scale-105"
                        >
                            <div className="text-indigo-600 mb-4 group-hover:scale-110 transition-transform">
                                <Upload size={48} />
                            </div>
                            <h3 className="text-xl font-semibold text-gray-800 mb-2">Nueva obra</h3>
                            <p className="text-gray-600 text-sm">
                                Sube y publica una nueva creación artística de forma anónima.
                            </p>
                        </Link>

                        <Link
                            to="/artista/gestionar"
                            className="group bg-gradient-to-br from-purple-50 to-pink-100 p-8 rounded-xl border border-purple-200 hover:shadow-lg transition-all duration-300 hover:scale-105"
                        >
                            <div className="text-purple-600 mb-4 group-hover:scale-110 transition-transform">
                                <Settings size={48} />
                            </div>
                            <h3 className="text-xl font-semibold text-gray-800 mb-2">Gestionar obras</h3>
                            <p className="text-gray-600 text-sm">
                                Edita títulos, precios y descripciones de tus obras publicadas.
                            </p>
                        </Link>

                        <div className="group bg-gradient-to-br from-green-50 to-teal-100 p-8 rounded-xl border border-green-200">
                            <div className="text-green-600 mb-4 group-hover:scale-110 transition-transform">
                                <BarChart3 size={48} />
                            </div>
                            <h3 className="text-xl font-semibold text-gray-800 mb-2">Estadísticas</h3>
                            <p className="text-gray-600 text-sm">
                                Próximamente: analítica de visualizaciones y ventas.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Bienvenida personalizada */}
                {user && (
                    <section className="px-8 pb-16">
                        <div className="max-w-2xl mx-auto text-center bg-gray-50 rounded-xl p-8">
                            <h3 className="text-lg font-semibold text-gray-800 mb-2">
                                ¡Bienvenido de vuelta, {user.username}! 👋
                            </h3>
                            <p className="text-gray-600">
                                Tu identidad está protegida mientras compartes tu arte con el mundo.
                            </p>
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}
