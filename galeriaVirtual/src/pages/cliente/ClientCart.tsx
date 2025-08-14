import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, X } from 'lucide-react';

import ClientNavbar from '../../components/cliente/ClientNavbar';
import { useCart } from '../../context/CartContext';
import { usePurchased } from '../../context/PurchasedContext';

import { detectCardType, isValidCardNumber } from '../../utils/luhnCheck';
import { transactionApi } from '../../services/transactionApi';
import { paymentApi } from '../../services/paymentApi';

const months = Array.from({ length: 12 }, (_, i) =>
    String(i + 1).padStart(2, '0'),
);
const years = Array.from({ length: 10 }, (_, i) =>
    String(new Date().getFullYear() + i),
);

export default function ClientCart() {
    const isProduction = useMemo(() => import.meta.env.MODE === 'production', []);
    const { items, removeItem, clearCart } = useCart();
    const { refresh } = usePurchased();

    const [cardNumber, setCardNumber] = useState('');
    const [cardType, setCardType] = useState('');
    const [fullName, setFullName] = useState('');
    const [month, setMonth] = useState('');
    const [year, setYear] = useState('');
    const [cvv, setCvv] = useState('');

    const [street, setStreet] = useState('');
    const [city, setCity] = useState('');
    const [state, setState] = useState('');
    const [zip, setZip] = useState('');
    const [country, setCountry] = useState('EC');

    const total = items.reduce((acc, i) => acc + i.price, 0);

    const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value.replace(/\D/g, '').slice(0, 16);
        setCardNumber(value);
        setCardType(detectCardType(value));
    };

    useEffect(() => {
        if (!isProduction) return;

        const OVERLAY_ID = '__client_cart_protect__';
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
                    background: rgba(0, 0, 0, 0.25);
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
    const formIsValid = () => {
        const isValidLength = cardType === 'American Express'
            ? cardNumber.length === 15 && cvv.length === 4
            : cardNumber.length === 16 && cvv.length === 3;

        const current = new Date();
        const expMonth = parseInt(month, 10);
        const expYear = parseInt(year, 10);
        const isExpired =
            expYear < current.getFullYear() ||
            (expYear === current.getFullYear() && expMonth < current.getMonth() + 1);

        return (
            isValidCardNumber(cardNumber) &&
            isValidLength &&
            !isExpired &&
            month && year && fullName.trim() &&
            street && city && state && zip && country
        );
    };

    const handlePay = async () => {
        if (!formIsValid()) {
            alert('Por favor completa todos los campos con datos válidos.');
            return;
        }

        try {
            const { data: list } = await paymentApi.list();
            const last4 = cardNumber.slice(-4);
            const existing = list.find(
                (m: any) => m.type === 'credit_card' && m.lastFourDigits === last4,
            );

            let paymentMethodId: string;

            if (existing) {
                paymentMethodId = existing.id;
            } else {
                const { data: pm } = await paymentApi.addCard(
                    cardNumber,
                    Number(month),
                    Number(year),
                    cvv,
                    fullName,
                    { street, city, state, zipCode: zip, country },
                );
                paymentMethodId = pm.id;
            }

            const { data: tx } = await transactionApi.create(
                items.map(i => i.id),
                paymentMethodId,
                'credit_card',
            );

            let status = tx.status;
            for (let i = 0; i < 5 && status === 'pending'; i++) {
                await new Promise(r => setTimeout(r, 2000));
                const { data: st } = await transactionApi.status(tx.id);
                status = st.status;
            }

            if (status !== 'confirmed') {
                alert('El pago no se completó. Intenta nuevamente.');
                return;
            }

            clearCart();
            await refresh();
            alert('Compra realizada con éxito. ¡Disfruta tus obras!');
        } catch (err: any) {
            const msg =
                err?.response?.data?.message ??
                err?.message ??
                'Error desconocido';
            alert(` ${msg}`);
        }
    };
    return (
        <div className="min-h-screen bg-white">
            <ClientNavbar />

            <div className="p-8">
                <h1 className="text-3xl font-serif font-bold mb-6">
                    Carrito OnlyArt
                </h1>

                {items.length === 0 ? (
                    <p className="text-gray-600">
                        Tu carrito está vacío.{' '}
                        <Link to="/cliente/dashboard" className="text-indigo-600 hover:underline">
                            Explora obras
                        </Link>
                        .
                    </p>
                ) : (
                    <div className="grid md:grid-cols-3 gap-6">

                        <div className="md:col-span-2 flex flex-col gap-4">
                            {items.map(item => (
                                <div key={item.id} className="flex border rounded-lg overflow-hidden shadow-sm">
                                    <div className="relative w-40 h-40 overflow-hidden">
                                        <img
                                            src={item.previewUrl}
                                            alt={item.title}
                                            className="w-full h-full object-cover pointer-events-none select-none"
                                            draggable={false}
                                        />
                                        <div className="absolute inset-0 bg-black/25 pointer-events-none" />
                                        <div className="absolute inset-0 flex items-center justify-center text-white font-bold text-xl pointer-events-none">
                                            ONLY ART
                                        </div>
                                    </div>

                                    <div className="p-4 flex-1">
                                        <h2 className="font-semibold text-lg">{item.title}</h2>
                                        <p className="text-sm text-gray-600">Artista: {item.artist}</p>
                                        <p className="text-sm font-bold mt-1">${item.price}</p>
                                    </div>

                                    <button
                                        onClick={() => removeItem(item.id)}
                                        className="p-4 text-red-600 hover:text-red-800"
                                        title="Eliminar obra"
                                    >
                                        <X />
                                    </button>
                                </div>
                            ))}
                        </div>


                        <div className="border p-6 rounded shadow-md">
                            <h2 className="text-lg font-semibold mb-4">💳 Información de pago</h2>


                            <div className="mb-3">
                                <label className="block text-sm font-medium">Número de tarjeta</label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    value={cardNumber}
                                    onChange={handleCardNumberChange}
                                    placeholder="1234567890123456"
                                    className="w-full mt-1 px-3 py-2 border rounded"
                                    onCopy={e => e.preventDefault()}
                                    onPaste={e => e.preventDefault()}
                                    onContextMenu={e => e.preventDefault()}
                                />
                                {cardType && (
                                    <p className="text-sm mt-1 text-indigo-600">Tipo: {cardType}</p>
                                )}
                            </div>


                            <div className="flex gap-4 mb-3">
                                <div className="flex-1">
                                    <label className="block text-sm font-medium">Mes</label>
                                    <select
                                        value={month}
                                        onChange={e => setMonth(e.target.value)}
                                        className="w-full mt-1 px-3 py-2 border rounded"
                                    >
                                        <option value="">--</option>
                                        {months.map(m => (
                                            <option key={m} value={m}>{m}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="flex-1">
                                    <label className="block text-sm font-medium">Año</label>
                                    <select
                                        value={year}
                                        onChange={e => setYear(e.target.value)}
                                        className="w-full mt-1 px-3 py-2 border rounded"
                                    >
                                        <option value="">----</option>
                                        {years.map(y => (
                                            <option key={y} value={y}>{y}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>


                            <div className="mb-3">
                                <label className="block text-sm font-medium">CVV</label>
                                <input
                                    type="password"
                                    inputMode="numeric"
                                    value={cvv}
                                    onChange={e =>
                                        setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))
                                    }
                                    className="w-full mt-1 px-3 py-2 border rounded"
                                    placeholder="123"
                                />
                            </div>


                            <div className="mb-3">
                                <label className="block text-sm font-medium">Nombre completo</label>
                                <input
                                    type="text"
                                    value={fullName}
                                    onChange={e => setFullName(e.target.value)}
                                    className="w-full mt-1 px-3 py-2 border rounded"
                                />
                            </div>


                            <div className="mb-4 grid grid-cols-2 gap-2">
                                <div className="col-span-2">
                                    <label className="block text-sm font-medium">Calle y número</label>
                                    <input
                                        type="text"
                                        value={street}
                                        onChange={e => setStreet(e.target.value)}
                                        className="w-full mt-1 px-3 py-2 border rounded"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium">Ciudad</label>
                                    <input
                                        type="text"
                                        value={city}
                                        onChange={e => setCity(e.target.value)}
                                        className="w-full mt-1 px-3 py-2 border rounded"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium">Estado</label>
                                    <input
                                        type="text"
                                        value={state}
                                        onChange={e => setState(e.target.value)}
                                        className="w-full mt-1 px-3 py-2 border rounded"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium">C.P.</label>
                                    <input
                                        type="text"
                                        value={zip}
                                        onChange={e => setZip(e.target.value)}
                                        className="w-full mt-1 px-3 py-2 border rounded"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium">País</label>
                                    <input
                                        type="text"
                                        value={country}
                                        onChange={e => setCountry(e.target.value)}
                                        className="w-full mt-1 px-3 py-2 border rounded"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-between items-center">
                                <button
                                    onClick={clearCart}
                                    className="flex items-center gap-1 bg-red-100 text-red-700 px-4 py-2 rounded hover:bg-red-200"
                                >
                                    <Trash2 size={16} /> Vaciar carrito
                                </button>

                                <button
                                    onClick={handlePay}
                                    className="bg-indigo-600 text-white px-6 py-2 rounded hover:bg-indigo-700"
                                >
                                    Pagar ${total.toFixed(2)}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}


