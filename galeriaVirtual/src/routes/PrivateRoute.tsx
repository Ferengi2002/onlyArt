import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { JSX } from 'react';

type Props = {
    children: JSX.Element;
    role?: 'admin' | 'cliente' | 'artista';
};

export default function PrivateRoute({ children, role }: Props) {
    const { isAuthenticated, user } = useAuth();


    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }


    if (role && user?.role !== role) {
        return <Navigate to="/unauthorized" replace />;
    }


    return children;
}


