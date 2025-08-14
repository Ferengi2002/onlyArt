import { getAuth, resetAuth } from '../context/AuthContext';

const BASE = import.meta.env.VITE_API_URL;
const TIMEOUT_MS = 10000;

type FetchOpts = {
    method?: string;
    headers?: Record<string, string>;
    body?: any;
    auth?: boolean;
    raw?: boolean;
};

async function apiFetch<T = any>(path: string, opts: FetchOpts = {}): Promise<T> {
    const { method = 'GET', auth = true, raw = false } = opts;
    const url = path.startsWith('http') ? path : `${BASE}${path}`;

    const headers: Record<string, string> = { ...(opts.headers || {}) };

    let body: BodyInit | undefined;
    if (opts.body instanceof FormData) {
        body = opts.body;
    } else if (opts.body != null) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(opts.body);
    }


    if (auth) {
        const { token } = getAuth();
        if (token && typeof token === 'string' && token.length > 10) {
            headers['Authorization'] = `Bearer ${token}`;
        }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
        const res = await fetch(url, {
            method,
            headers,
            body,
            signal: controller.signal,
        });

        clearTimeout(timeout);

        if (res.status === 401) {
            resetAuth();
            throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
        }

        if (!res.ok) {
            let msg = `Error ${res.status}`;
            try {
                const errJson = await res.json();
                msg = errJson.message || msg;
            } catch (e) {
                throw new Error('Error de red o servidor');
            }
            throw new Error(msg);
        }

        if (raw) return (await res.blob()) as any;
        if (res.status === 204) return undefined as any;

        return await res.json() as T;

    } catch (error: any) {
        if (error.name === 'AbortError') {
            throw new Error('La solicitud tardó demasiado y fue cancelada.');
        }
        throw new Error(error?.message || 'Error desconocido en la solicitud.');
    }
}

export { apiFetch };
