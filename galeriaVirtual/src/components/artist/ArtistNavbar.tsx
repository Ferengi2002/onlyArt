import { Link, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Upload, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useBalance } from '../../hooks/useMyBalance';


export default function ArtistNavbar() {

    const { user, logout } = useAuth();
    const balance = useBalance(!!user);
    const navigate = useNavigate();

    if (user?.role !== 'artista') return null;
    if (user === undefined) return null;

    return (
        <header className="flex items-center justify-between py-4 px-8 shadow bg-gray-200">
            {/* Logo */}
            <Link
                to="/artista/dashboard"
                className="text-2xl font-bold font-serif tracking-tight"
            >
                ONLY<span className="text-indigo-600">ART</span>
            </Link>

            {/* Saldo */}
            <span className="text-sm">
                Saldo: <strong>${Number(balance).toFixed(2)}</strong>
            </span>

            {/* Acciones */}
            <div className="flex items-center gap-4 text-sm">
                <Link
                    to="/artista/gestionar"
                    className="flex items-center gap-1 hover:text-indigo-500"
                >
                    <LayoutDashboard size={16} />
                    <span>Panel de artista</span>
                </Link>
                <Link
                    to="/artista/upload"
                    className="flex items-center gap-1 hover:text-indigo-500"
                >
                    <Upload size={16} />
                    <span>Subir obra</span>
                </Link>

                <button
                    onClick={() => {
                        logout();
                        navigate('/login');
                    }}
                    className="flex items-center gap-1 hover:text-indigo-500"
                >
                    <LogOut size={16} />
                    <span>Cerrar sesión</span>
                </button>
            </div>
        </header>
    );
}


