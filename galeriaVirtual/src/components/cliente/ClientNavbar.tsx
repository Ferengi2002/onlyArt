import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LogOut, ShoppingCart } from 'lucide-react';
import { useCart } from '../../context/CartContext';


export default function ClientNavbar() {

    const { user, logout } = useAuth();
    const { items } = useCart();
    const navigate = useNavigate();

    if (user?.role !== 'cliente') return null;
    if (user === undefined) return null;

    return (
        <header className="flex items-center justify-between py-4 px-8 shadow bg-gray-200">
            {/* Logo */}
            <Link to="/cliente/dashboard" className="text-2xl font-bold font-serif tracking-tight">
                ONLY<span className="text-indigo-600">ART</span>
            </Link>

            { /* Saludo al usuario */}
            <div className="text-sm text-gray-700">
                <span className="font-semibold">
                    {String(user?.username || '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}
                </span>
                <span className="ml-2">Bienvenido</span>
            </div>

            {/* Acciones */}
            <div className="flex items-center gap-4 text-sm">

                <Link
                    to="/cliente/obras"
                    className="hover:text-indigo-600"
                >
                    Mis obras
                </Link>
                <Link
                    to="/cliente/carrito"
                    className="flex items-center gap-1 hover:text-indigo-600 relative"
                >
                    <ShoppingCart size={18} />
                    <span>Carrito</span>
                    {Number(items?.length) > 0 && (
                        <span className="absolute -top-2 -right-3 text-xs bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center">
                            {Number(items.length)}
                        </span>
                    )}
                </Link>

                <button
                    onClick={() => {
                        logout();
                        navigate('/login');
                    }}
                    className="flex items-center gap-1 hover:text-indigo-600"
                >
                    <LogOut size={18} /> <span>Cerrar sesión</span>
                </button>
            </div>
        </header>
    );
}

