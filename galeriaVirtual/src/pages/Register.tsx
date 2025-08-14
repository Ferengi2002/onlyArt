// ...importaciones
import { useState } from 'react';
import { Eye, EyeOff, Palette, ShoppingCart } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

export default function Register() {
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);

    const navigate = useNavigate();

    const hasMinLength = password.length >= 8;
    const hasUppercase = /[A-Z]/.test(password);
    const hasNumber = /\d/.test(password);
    const hasSymbol = /[\W_]/.test(password);
    const isValidPassword = hasMinLength && hasUppercase && hasNumber && hasSymbol;

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();

        setErrorMsg('');
        setSuccess('');
        if (loading) return;

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!username || !email || !password || !confirmPassword || !role) {
            return setErrorMsg('Por favor completa todos los campos.');
        }

        if (!emailRegex.test(email)) {
            return setErrorMsg('Correo electrónico no válido.');
        }

        if (!isValidPassword) {
            return setErrorMsg('La contraseña no cumple con los requisitos.');
        }

        if (password !== confirmPassword) {
            return setErrorMsg('Las contraseñas no coinciden.');
        }

        setLoading(true);

        try {
            await api.get('/health');
        } catch (connError) {
            setErrorMsg('No se pudo establecer conexión con el servidor. Intenta más tarde.');
            setLoading(false);
            return;
        }

        try {
            const roleMapped = role === 'cliente' ? 'client' : 'author';
            const payload = { username, email, password, role: roleMapped };

            const response = await api.post('/auth/register', payload);
            if (response.status !== 201) {
                throw new Error('Error al registrar el usuario.');
            }
            setSuccess('Registro exitoso. Ya puedes iniciar sesión.');
            setUsername('');
            setEmail('');
            setPassword('');
            setConfirmPassword('');
            setRole('');

            setTimeout(() => navigate('/login'), 3000);
        } catch (err: any) {
            const backendMsg = err.response?.data?.message || err.message || 'Error desconocido';
            setErrorMsg(backendMsg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
            <form
                onSubmit={handleRegister}
                className="bg-white shadow-lg rounded-lg p-8 w-full max-w-md border"
            >
                <h1 className="text-2xl font-bold mb-6 text-center font-serif">Crear cuenta</h1>

                <label className="block font-medium mb-1">Nombre de usuario</label>
                <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.trim())}
                    onPaste={(e) => e.preventDefault()}
                    onCopy={(e) => e.preventDefault()}
                    onCut={(e) => e.preventDefault()}
                    required
                    className="w-full px-4 py-2 border rounded mb-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />

                <label className="block font-medium mb-1">Correo electrónico</label>
                <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value.trim())}
                    onPaste={(e) => e.preventDefault()}
                    onCopy={(e) => e.preventDefault()}
                    onCut={(e) => e.preventDefault()}
                    required
                    className="w-full px-4 py-2 border rounded mb-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />

                <label className="block font-medium mb-1">Contraseña</label>
                <div className="relative">
                    <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onPaste={(e) => e.preventDefault()}
                        onCopy={(e) => e.preventDefault()}
                        onCut={(e) => e.preventDefault()}
                        required
                        className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-indigo-500 mb-2 pr-10"
                    />
                    <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-2.5 text-gray-600 hover:text-indigo-600"
                        aria-label="Mostrar contraseña"
                    >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                </div>

                <ul className="text-sm text-neutral-600 mb-4 ml-2 space-y-1">
                    <li className={hasMinLength ? 'text-green-600' : ''}>
                        {hasMinLength ? '✅' : '⬜'} Mínimo 8 caracteres
                    </li>
                    <li className={hasUppercase ? 'text-green-600' : ''}>
                        {hasUppercase ? '✅' : '⬜'} Al menos una letra mayúscula
                    </li>
                    <li className={hasNumber ? 'text-green-600' : ''}>
                        {hasNumber ? '✅' : '⬜'} Al menos un número
                    </li>
                    <li className={hasSymbol ? 'text-green-600' : ''}>
                        {hasSymbol ? '✅' : '⬜'} Al menos un símbolo
                    </li>
                </ul>

                <label className="block font-medium mb-1">Confirmar contraseña</label>
                <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onPaste={(e) => e.preventDefault()}
                    onCopy={(e) => e.preventDefault()}
                    onCut={(e) => e.preventDefault()}
                    required
                    className={`w-full px-4 py-2 border rounded mb-4 focus:outline-none focus:ring-2 ${confirmPassword && password !== confirmPassword
                        ? 'border-red-500 focus:ring-red-500'
                        : 'focus:ring-indigo-500'
                        }`}
                />

                <label className="block font-medium mb-1">¿Qué tipo de cuenta deseas crear?</label>
                <div className="flex gap-4 mb-4">
                    <button
                        type="button"
                        onClick={() => setRole('cliente')}
                        disabled={loading}
                        className={`flex-1 py-2 rounded border flex items-center justify-center gap-2 ${role === 'cliente'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-white text-gray-700 hover:bg-gray-100'
                            }`}
                    >
                        <ShoppingCart size={18} /> Cliente
                    </button>
                    <button
                        type="button"
                        onClick={() => setRole('artista')}
                        disabled={loading}
                        className={`flex-1 py-2 rounded border flex items-center justify-center gap-2 ${role === 'artista'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-white text-gray-700 hover:bg-gray-100'
                            }`}
                    >
                        <Palette size={18} /> Artista
                    </button>
                </div>

                {errorMsg && <p className="text-red-600 text-sm mb-4">{errorMsg}</p>}
                {success && <p className="text-green-600 text-sm mb-4">{success}</p>}

                <button
                    type="submit"
                    disabled={loading}
                    className={`w-full py-2 px-4 rounded transition ${loading
                        ? 'bg-gray-400 text-white cursor-not-allowed'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                        }`}
                >
                    {loading ? 'Registrando...' : 'Registrarse'}
                </button>

                <div className="text-center mt-4 text-sm text-neutral-600">
                    ¿Ya tienes una cuenta?{' '}
                    <a
                        href="/login"
                        className="text-indigo-600 hover:underline font-medium"
                    >
                        Inicia sesión aquí
                    </a>
                </div>
            </form>
        </section>
    );
}
