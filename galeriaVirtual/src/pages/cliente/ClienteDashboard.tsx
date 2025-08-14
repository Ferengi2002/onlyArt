import { useState, useEffect, useMemo } from 'react';
import ClientNavbar from '../../components/cliente/ClientNavbar';
import ArtworkCarousel from '../../components/ArtworkCarousel';
import ArtworkPreviewModal from '../../components/ArtworkPreviewModal';

import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { usePurchased } from '../../context/PurchasedContext';

import artworkApi from '../../services/artworkApi';

type Art = {
  id: string;
  title: string;
  artist: string;
  ownerUuid: string;
  thumbUrl: string;
  previewUrl: string;
  price: number;
  isUnlocked?: boolean;
};

function mapToArt(data: any[], purchasedIds: string[]): Art[] {
  const base = import.meta.env.VITE_IMAGE_URL || '/artworks/images';
  const cleanBase = base.replace(/\/$/, '');

  return data
    .map((a: any) => {
      const id = a.id;
      const isUnlocked = a.purchased ?? false;

      const file = `${id}_${isUnlocked ? 'original' : 'watermarked'}.webp`;
      const url = `${cleanBase}/public/${file}`;

      return {
        id,
        title: a.title,
        artist: 'Anónimo',
        ownerUuid: a.authorReference,
        thumbUrl: url,
        previewUrl: url,
        price: Number(a.price),
        isUnlocked,
      };
    })
    .filter((art) => !purchasedIds.includes(art.id));
}

export default function ClientDashboard() {
  useAuth();

  const { addItem } = useCart();
  const { purchased } = usePurchased();
  const purchasedIds = useMemo(() => purchased.map((p) => p.id), [purchased]);

  const [feed, setFeed] = useState<Art[]>([]);
  const [results, setResults] = useState<Art[]>([]);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Art | null>(null);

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

  useEffect(() => {
    artworkApi
      .publicFeed(50)
      .then(({ data }) => {
        const raw = Array.isArray(data.artworks) ? data.artworks : data;
        const mapped = mapToArt(raw, purchasedIds);
        setFeed(mapped);
      })
  }, [purchasedIds]);

  useEffect(() => {
    const term = query.trim().toLowerCase();

    const delay = setTimeout(() => {
      if (!term) {
        setResults([]);
        return;
      }

      artworkApi
        .publicFeed(100)
        .then(({ data }) => {
          const raw = Array.isArray(data.artworks) ? data.artworks : data;
          const all = mapToArt(raw, purchasedIds);
          const filtered = all.filter(
            (a) =>
              a.title.toLowerCase().includes(term) ||
              a.artist.toLowerCase().includes(term)
          );
          setResults(filtered);
        })
        .catch(() => setResults([]));
    }, 500);

    return () => clearTimeout(delay);
  }, [query, purchasedIds]);

  const listToShow = results.length > 0 ? results : feed;

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <ClientNavbar />

      <main className="flex-1">
        <section className="flex flex-col md:flex-row items-center justify-between px-8 py-20 gap-12">
          <div className="flex-1">
            <h1 className="text-4xl md:text-5xl font-serif font-bold mb-6 leading-tight">
              Encuentra arte que <span className="text-indigo-600">inspira</span>.
            </h1>
            <p className="text-neutral-700 text-lg max-w-xl">
              Explora, aprecia y adquiere obras de artistas únicos. Tu identidad permanece segura.
            </p>
          </div>
          <div className="flex-1">
            <img
              src="https://picsum.photos/seed/clientehero/600/400?grayscale&blur"
              alt="Arte cliente"
              className="rounded-lg shadow-xl w-full h-auto"
            />
          </div>
        </section>

        <div className="px-8 mb-12 flex justify-center">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por obra o artista…"
            className="w-full max-w-xl px-5 py-3 border rounded-lg focus:ring-2 focus:ring-indigo-600 text-base"
            onCopy={(e) => e.preventDefault()}
            onPaste={(e) => e.preventDefault()}
            onCut={(e) => e.preventDefault()}
          />
        </div>

        <div className="px-8">
          <ArtworkCarousel
            title={results.length ? `Resultados para “${query}”` : 'Obras destacadas'}
            list={listToShow}
            onOpen={(art) => setOpen({ ...art, price: Number(art.price ?? 0) })}
          />
        </div>
      </main>

      {open && (
        <ArtworkPreviewModal
          title={open.title}
          artist={open.artist}
          imageUrl={open.previewUrl}
          price={open.price}
          onClose={() => setOpen(null)}
          isOwner={false}
          isUnlocked={open.isUnlocked}
          forClient={true}
          onAddToCart={() => {
            addItem({
              id: open.id,
              title: open.title,
              artist: open.artist,
              price: open.price,
              previewUrl: open.previewUrl,
            });
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}
