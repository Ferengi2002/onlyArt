const BASE = import.meta.env.VITE_API_URL;

async function handleResponse(res: Response) {
    let message = 'Error desconocido';

    try {
        const data = await res.json();
        if (data?.message) message = data.message;
    } catch (e) {
        throw new Error('Error de red o servidor');

    }

    throw new Error(message);
}


export async function loginApi(email: string, password: string) {
    const payload = {
        email: email.trim().toLowerCase(),
        password: password.trim(),
    };

    const res = await fetch(`${BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });

    if (!res.ok) await handleResponse(res);
    return res.json();
}


export async function registerApi(
    email: string,
    username: string,
    password: string,
    role: 'author' | 'buyer'
) {
    const payload = {
        email: email.trim().toLowerCase(),
        username: username.trim().replace(/[<>]/g, ''),
        password: password.trim(),
        role,
    };

    const res = await fetch(`${BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });

    if (!res.ok) await handleResponse(res);
    return res.json();
}
