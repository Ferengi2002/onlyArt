import { Link } from 'react-router-dom';


export default function Navbar() {
    return (
        <header className="flex items-center justify-between py-4 px-8 shadow bg-gray-200">
            <Link to="/" className="text-2xl font-bold font-serif tracking-tight">
                ONLY<span className="text-indigo-600">ART</span>
            </Link>

            <nav className="flex gap-6 text-sm">
                <Link to="/" className="hover:text-indigo-600 transition">Inicio</Link>
                <Link to="/login" className="hover:text-indigo-600 transition">Iniciar sesión</Link>
            </nav>
        </header>
    );
}

