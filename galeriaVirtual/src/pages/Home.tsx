import { useEffect } from 'react';

export default function Home() {

    const isProduction = import.meta.env.PROD;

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
        <section className="flex flex-col md:flex-row items-center justify-between px-8 py-20 gap-12">
            <div className="flex-1">
                <h1 className="text-5xl font-serif font-bold mb-6 leading-tight">
                    Transforma tu talento<br />
                    en <span className="text-indigo-600">arte digital</span>.
                </h1>
                <p className="text-neutral-700 text-lg max-w-xl">
                    Compra y vende sin límites, sin juicios, <strong>sin revelar tu identidad</strong>.
                    ONLY ART es la plataforma donde el anonimato protege la autenticidad.
                </p>
            </div>

            <div className="flex-1">
                <img
                    src="https://picsum.photos/600/400?grayscale&blur"
                    alt="Arte"
                    className="rounded-lg shadow-xl w-full h-auto"
                />
            </div>
        </section>
    );
}
