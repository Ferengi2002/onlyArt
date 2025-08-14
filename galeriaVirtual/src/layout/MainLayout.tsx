import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useEffect, useState } from 'react';

export default function MainLayout() {
    const [shouldProtect, setShouldProtect] = useState(false);

    useEffect(() => {
        const isProd = !window.location.hostname.includes('localhost');
        setShouldProtect(isProd);
    }, []);

    useEffect(() => {
        if (!shouldProtect) return;

        const OVERLAY_ID = '__main_protect_overlay__';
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
                    opacity: 1;
                    transition: opacity 0.2s ease;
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
            try {
                const h = window.outerHeight - window.innerHeight;
                const w = window.outerWidth - window.innerWidth;
                if (h > 160 || w > 160) {
                    triggerOverlay(1000);
                }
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
    }, [shouldProtect]);

    return (
        <div className="flex flex-col min-h-screen">
            <Navbar />
            <main className="flex-grow">
                <Outlet />
            </main>
            <Footer />
        </div>
    );
}
