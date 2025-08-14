import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';


const mapRole = (role: string): 'admin' | 'artista' | 'cliente' => {
    if (role === 'author') return 'artista';
    if (role === 'admin') return 'admin';
    return 'cliente';
};

export default function Login() {
    const { login } = useAuth();
    const navigate = useNavigate();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPwd, setShowPwd] = useState(false);
    const [error, setError] = useState('');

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

            const blockCombos =
                (e.ctrlKey && ['u', 's'].includes(e.key.toLowerCase())) ||
                (e.ctrlKey && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase())) ||
                e.key === 'F12';

            if (blockCombos) {
                e.preventDefault();
                e.stopImmediatePropagation();
                blurScreen();
            }
        };

        const handleKeyUp = () => unblurScreen();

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

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!email || !password) {
            setError('Todos los campos son obligatorios.');
            return;
        }

        try {

            const response = await api.post('auth/login', { email, password });

            const data = response.data;

            if (!data?.user || !data?.accessToken) {
                throw new Error('Respuesta inválida del servidor.');
            }

            login(
                {
                    uuid: data.user.id,
                    email: data.user.email,
                    username: data.user.username ?? data.user.email.split('@')[0],
                    role: mapRole(data.user.role),
                },
                data.accessToken,
            );

            navigate(
                data.user.role === 'admin' ? '/admin/dashboard'
                    : data.user.role === 'author' ? '/artista/dashboard'
                        : '/cliente/dashboard'
            );
        } catch (err: any) {

            const message = err?.response?.data?.message;

            if (Array.isArray(message)) {
                setError(message[0]);
            } else if (typeof message === 'string') {
                setError(message);
            } else {
                setError('Credenciales inválidas');
            }
        }
    };

    return (
        <section className="min-h-screen flex items-center justify-center bg-gray-100">
            <form onSubmit={handleSubmit} className="bg-white p-8 rounded shadow-lg max-w-md w-full border" autoComplete="off">
                <h2 className="text-xl font-bold text-center mb-6 font-serif">Iniciar sesión</h2>

                <label className="block mb-1 font-medium">Correo electrónico</label>
                <input value={email} onChange={e => setEmail(e.target.value.trim())} type="email" required
                    className="w-full px-4 py-2 mb-4 border rounded focus:ring-2 focus:ring-indigo-500"
                    onCopy={e => e.preventDefault()}
                    onPaste={e => e.preventDefault()} />

                <label className="block mb-1 font-medium">Contraseña</label>
                <div className="relative mb-4">
                    <input value={password} onChange={e => setPassword(e.target.value)}
                        type={showPwd ? 'text' : 'password'} required
                        className="w-full px-4 py-2 border rounded focus:ring-2 focus:ring-indigo-500 pr-10"
                        onCopy={e => e.preventDefault()}
                        onPaste={e => e.preventDefault()} />
                    <button type="button" onClick={() => setShowPwd(p => !p)}
                        className="absolute inset-y-0 right-2 flex items-center text-gray-600 hover:text-gray-800">
                        {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                </div>

                {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

                <button className="w-full py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition">
                    Iniciar sesión
                </button>

                <p className="text-sm text-center mt-4">
                    ¿No tienes cuenta? <Link to="/register" className="text-indigo-600 hover:underline">Regístrate</Link>
                </p>
            </form>
        </section>
    );
}
