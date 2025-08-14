import { Routes, Route } from 'react-router-dom';
import MainLayout from '../layout/MainLayout';

import Home from '../pages/Home';
import Login from '../pages/Login';
import Register from '../pages/Register';

import ClienteDashboard from '../pages/cliente/ClienteDashboard';
import ArtistaDashboard from '../pages/artista/ArtistaDashboard';
import AdminDashboard from '../pages/admin/AdminDashboard';
import Unauthorized from '../pages/Unauthorized';

import AdminUsers from '../pages/admin/AdminUsers';
import AdminArtworks from '../pages/admin/AdminArtworks';

import PrivateRoute from './PrivateRoute';
import ArtistManageArtworks from '../pages/artista/ArtistManageArtworks';
import ArtistUploadPage from '../pages/artista/ArtistUploadPage';
import ClientCart from '../pages/cliente/ClientCart';
import ClientPurchases from '../pages/cliente/ClientPurchases';

export default function AppRouter() {
    return (
        <Routes>
            {/* Rutas públicas con layout */}
            <Route element={<MainLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
            </Route>

            {/* Cliente */}
            <Route
                path="/cliente/dashboard"
                element={
                    <PrivateRoute role="cliente">
                        <ClienteDashboard />
                    </PrivateRoute>
                }
            />
            <Route
                path="/cliente/obras"
                element={
                    <PrivateRoute role="cliente">
                        <ClientPurchases />
                    </PrivateRoute>
                }
            />
            <Route
                path="/cliente/carrito"
                element={
                    <PrivateRoute role="cliente">
                        <ClientCart />
                    </PrivateRoute>
                }
            />

            {/* Artista */}
            <Route
                path="/artista/dashboard"
                element={
                    <PrivateRoute role="artista">
                        <ArtistaDashboard />
                    </PrivateRoute>
                }
            />
            <Route
                path="/artista/gestionar"
                element={
                    <PrivateRoute role="artista">
                        <ArtistManageArtworks />
                    </PrivateRoute>
                }
            />
            <Route
                path="/artista/upload"
                element={
                    <PrivateRoute role="artista">
                        <ArtistUploadPage />
                    </PrivateRoute>
                }
            />

            {/* Admin */}
            <Route
                path="/admin/dashboard"
                element={
                    <PrivateRoute role="admin">
                        <AdminDashboard />
                    </PrivateRoute>
                }
            />
            <Route
                path="/admin/users"
                element={
                    <PrivateRoute role="admin">
                        <AdminUsers />
                    </PrivateRoute>
                }
            />
            <Route
                path="/admin/artworks"
                element={
                    <PrivateRoute role="admin">
                        <AdminArtworks />
                    </PrivateRoute>
                }
            />

            {/* Ruta genérica */}
            <Route path="/unauthorized" element={<Unauthorized />} />
        </Routes>
    );
}
