import { useEffect, useState } from 'react';
import AdminSidebar from '../../components/admin/AdminSidebar';
import { Download, Eye, Pencil, Trash2 } from 'lucide-react';
import { fetchAllUsers, type AdminUser } from '../../services/adminApi';

export type User = AdminUser;

export default function AdminUsers() {
    const [users, setUsers] = useState<User[]>([]);
    const [roleFilter, setRoleFilter] = useState<'todos' | 'admin' | 'cliente' | 'artista'>('todos');
    const [loading, setLoading] = useState(true);
    const [err, setErr] = useState<string | null>(null);

    const isProduction = !window.location.hostname.includes('localhost');

    useEffect(() => {
        if (!isProduction) return;

        const OVERLAY_ID = '__admin_users_protect__';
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
                    background: rgba(0, 0, 0, 0.3);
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

    useEffect(() => {
        let alive = true;
        (async () => {
            try {
                const list = await fetchAllUsers();
                if (!alive) return;
                if (list && list.length > 0) {
                    setUsers(list);
                } else {
                    setErr('No hay usuarios registrados.');
                }
            } catch (e: any) {
                if (!alive) return;
                setErr(e.message || 'Error cargando usuarios.');
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => { alive = false; };
    }, []);

    const filteredUsers = roleFilter === 'todos'
        ? users
        : users.filter((u) => u.role === roleFilter);

    return (
        <div className="flex min-h-screen">
            <AdminSidebar />

            <main className="flex-1 p-8 bg-gray-50">
                <div className="flex justify-between items-center mb-6">
                    <h1 className="text-2xl font-bold font-serif">Gestión de Usuarios</h1>
                    <button
                        onClick={() => alert('Simulación de exportación')}
                        className="flex items-center gap-2 text-sm bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700"
                    >
                        <Download size={16} /> Exportar
                    </button>
                </div>

                {loading && <p className="text-gray-500 mb-4">Cargando...</p>}
                {err && <p className="text-red-600 mb-4">{err}</p>}

                <div className="mb-4">
                    <label className="text-sm font-medium mr-2">Filtrar por rol:</label>
                    <select
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value as 'todos' | 'admin' | 'cliente' | 'artista')}
                        className="border px-3 py-1 rounded text-sm"
                    >
                        <option value="todos">Todos</option>
                        <option value="admin">Admin</option>
                        <option value="cliente">Cliente</option>
                        <option value="artista">Artista</option>
                    </select>
                </div>

                <div className="overflow-x-auto bg-white border rounded shadow">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-indigo-600 text-white">
                            <tr>
                                <th className="px-4 py-2">UUID</th>
                                <th className="px-4 py-2">Usuario</th>
                                <th className="px-4 py-2">Correo</th>
                                <th className="px-4 py-2">Rol</th>
                                <th className="px-4 py-2 text-center">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredUsers.map((u) => (
                                <tr key={u.uuid} className="border-t hover:bg-gray-50">
                                    <td className="px-4 py-2 font-mono text-xs">{u.uuid}</td>
                                    <td className="px-4 py-2">{u.username}</td>
                                    <td className="px-4 py-2">{u.email ?? '—'}</td>
                                    <td className="px-4 py-2 capitalize">{u.role}</td>
                                    <td className="px-4 py-2 flex gap-2 justify-center">
                                        <button
                                            onClick={() => alert(` Ver: ${u.username}`)}
                                            className="text-indigo-600 hover:text-indigo-800"
                                            title="Ver"
                                        >
                                            <Eye size={16} />
                                        </button>
                                        <button
                                            onClick={() => alert(` Editar: ${u.username}`)}
                                            className="text-green-600 hover:text-green-800"
                                            title="Editar"
                                        >
                                            <Pencil size={16} />
                                        </button>
                                        <button
                                            onClick={() => alert(` Eliminar: ${u.username}`)}
                                            className="text-red-600 hover:text-red-800"
                                            title="Eliminar"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}

                            {!loading && filteredUsers.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="text-center text-gray-500 py-4">
                                        No hay usuarios registrados con ese rol.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </main>
        </div>
    );
}
