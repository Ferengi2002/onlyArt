import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import ArtworkCard from './ArtworkCard';
import type { Artwork } from './ArtworkCard';
import { usePurchased } from '../context/PurchasedContext'; //


interface Props {
    title: string;
    list: Artwork[];
    onOpen: (art: Artwork) => void;
}

export default function ArtworkCarousel({ title, list, onOpen }: Props) {
    const { user } = useAuth();
    const ref = useRef<HTMLDivElement | null>(null);
    const { purchased } = usePurchased();
    const purchasedIds = new Set(purchased.map(p => p.id));

    const scroll = (dir: 'left' | 'right') => {
        if (!ref.current) return;
        ref.current.scrollBy({ left: dir === 'left' ? -300 : 300, behavior: 'smooth' });
    };

    return (
        <section className="mb-10">
            <div className="flex justify-between items-center mb-3">
                <h2 className="text-lg font-semibold">{title}</h2>
                <div className="flex gap-2">
                    <button onClick={() => scroll('left')} className="p-1 hover:bg-gray-200 rounded">
                        <ChevronLeft size={20} />
                    </button>
                    <button onClick={() => scroll('right')} className="p-1 hover:bg-gray-200 rounded">
                        <ChevronRight size={20} />
                    </button>
                </div>
            </div>
            <div ref={ref} className="flex gap-4 overflow-x-auto scroll-smooth snap-x pb-3">
                {list.map(art => (
                    <div key={art.id} className="snap-start shrink-0 w-64">
                        <ArtworkCard
                            art={{
                                ...art,
                                isUnlocked: art.isUnlocked || art.ownerUuid === user?.uuid || purchasedIds.has(art.id)
                            }}
                            onOpen={() => onOpen(art)}
                        />
                    </div>
                ))}
            </div>
        </section>
    );
}


