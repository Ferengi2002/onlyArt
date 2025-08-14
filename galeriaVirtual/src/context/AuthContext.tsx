import { createContext, useContext, useEffect, useState } from 'react';

export type UserInfo = {
    uuid: string;
    role: 'admin' | 'cliente' | 'artista';
    email: string;
    username: string;
};

type AuthContextType = {
    user: UserInfo | null;
    token: string | null;
    login: (u: UserInfo, t: string) => void;
    logout: () => void;
    isAuthenticated: boolean;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<UserInfo | null>(null);
    const [token, setToken] = useState<string | null>(null);

    const isValidUser = (u: any): u is UserInfo =>
        u &&
        typeof u.uuid === 'string' &&
        typeof u.email === 'string' &&
        typeof u.username === 'string' &&
        ['admin', 'cliente', 'artista'].includes(u.role);

    const isValidToken = (t: string) =>
        /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+$/.test(t);

    useEffect(() => {
        try {
            const rawUser = localStorage.getItem('onlyart_user');
            const rawToken = localStorage.getItem('onlyart_token');

            if (rawUser && rawToken) {
                const parsedUser = JSON.parse(rawUser);
                if (isValidUser(parsedUser) && isValidToken(rawToken)) {
                    setUser(parsedUser);
                    setToken(rawToken);
                    return;
                }
            }

            localStorage.removeItem('onlyart_user');
            localStorage.removeItem('onlyart_token');
            setUser(null);
            setToken(null);
        } catch {
            localStorage.removeItem('onlyart_user');
            localStorage.removeItem('onlyart_token');
            setUser(null);
            setToken(null);
        }
    }, []);

    const login = (u: UserInfo, t: string) => {
        if (isValidUser(u) && isValidToken(t)) {
            setUser(u);
            setToken(t);
            localStorage.setItem('onlyart_user', JSON.stringify(u));
            localStorage.setItem('onlyart_token', t);
        } else {
            throw new Error('Datos de usuario o token inválidos');
        }
    };

    const logout = () => {
        setUser(null);
        setToken(null);
        localStorage.removeItem('onlyart_user');
        localStorage.removeItem('onlyart_token');
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                login,
                logout,
                isAuthenticated: !!user && !!token
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
    return ctx;
};

export const getAuth = (): { user: UserInfo | null; token: string | null } => {
    try {
        const rawUser = localStorage.getItem('onlyart_user');
        const token = localStorage.getItem('onlyart_token');
        const user = rawUser ? JSON.parse(rawUser) : null;

        if (
            user &&
            typeof user.uuid === 'string' &&
            typeof user.email === 'string' &&
            typeof user.username === 'string' &&
            ['admin', 'cliente', 'artista'].includes(user.role) &&
            token
        ) {
            return { user, token };
        }
    } catch {
        // Si hay un error al parsear, retornamos null
        localStorage.removeItem('onlyart_user');
        localStorage.removeItem('onlyart_token');
    }
    return { user: null, token: null };
};
// limpiar almacenamiento y redirigir a login
export const resetAuth = () => {
    localStorage.removeItem('onlyart_user');
    localStorage.removeItem('onlyart_token');
    window.location.replace('/login');
};
