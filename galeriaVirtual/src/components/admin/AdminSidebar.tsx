
import { LogOut, LayoutDashboard, Users, Image } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';


export default function AdminSidebar() {

    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    if (user?.role !== 'admin') return null;
    if (user === undefined) return null;

    return (
        <aside className="w-64 min-h-screen bg-indigo-700 text-white flex flex-col justify-between px-6 py-8 select-none">
            <div>
                <h1 className="text-2xl font-bold mb-8 font-serif">ONLY ART</h1>

                <nav className="space-y-4 text-sm font-medium">
                    <Link to="/admin/dashboard" className="flex items-center gap-2 hover:text-indigo-200">
                        <LayoutDashboard size={18} /> Dashboard
                    </Link>
                    <Link to="/admin/users" className="flex items-center gap-2 hover:text-indigo-200">
                        <Users size={18} /> Usuarios
                    </Link>
                    <Link to="/admin/artworks" className="flex items-center gap-2 hover:text-indigo-200">
                        <Image size={18} /> Obras
                    </Link>
                </nav>
            </div>

            <div className="text-xs text-white/90 mt-6">
                <p className="mb-2">
                    Admin: <strong>{String(user?.username || '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</strong>
                </p>
                <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 bg-white text-indigo-700 px-3 py-1.5 rounded hover:bg-gray-100 text-sm"
                >
                    <LogOut size={16} /> Cerrar sesión
                </button>
            </div>
        </aside>
    );
}


