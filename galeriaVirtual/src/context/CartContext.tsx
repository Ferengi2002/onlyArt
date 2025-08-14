import { createContext, useContext, useState } from 'react';


export type CartItem = {
    id: string;
    title: string;
    artist: string;
    price: number;
    previewUrl: string;
};


type CartContextType = {
    items: CartItem[];
    addItem: (item: CartItem) => void;
    removeItem: (id: string) => void;
    clearCart: () => void;
};

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider = ({ children }: { children: React.ReactNode }) => {
    const [items, setItems] = useState<CartItem[]>([]);

    const addItem = (item: CartItem) => {
        if (
            typeof item.id !== 'string' ||
            typeof item.title !== 'string' ||
            typeof item.artist !== 'string' ||
            typeof item.previewUrl !== 'string' ||
            typeof item.price !== 'number' ||
            item.price < 0 ||
            item.title.length > 100 ||
            item.artist.length > 100
        ) {
            throw new Error('Datos de la obra inválidos');
            return;
        }

        setItems((prev) => {
            if (prev.find((i) => i.id === item.id)) return prev;
            return [...prev, item];
        });
    };

    const removeItem = (id: string) => {
        setItems((prev) => prev.filter((i) => i.id !== id));
    };

    const clearCart = () => {
        setItems([]);
    };

    return (
        <CartContext.Provider
            value={{
                items: items.map(item => Object.freeze({ ...item })),
                addItem,
                removeItem,
                clearCart,
            }}
        >
            {children}
        </CartContext.Provider>
    );
};


export const useCart = () => {
    const context = useContext(CartContext);
    if (!context) throw new Error('useCart debe usarse dentro de CartProvider');
    return context;
};

