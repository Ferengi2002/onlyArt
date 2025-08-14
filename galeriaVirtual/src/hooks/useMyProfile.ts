import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

interface MyProfile {
    id: string;
    username: string;
    bio?: string;
    artistType?: string;
    generalLocation?: string;
    preferredStyles?: string[];
    preferredMediums?: string[];
    isPublic?: boolean;
}

export function useMyProfile(enabled = false) {
    const { user } = useAuth();
    const [profile, setProfile] = useState<MyProfile | null>(null);
    const [loading, setLoading] = useState(enabled);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!enabled || !user) return;

        let isMounted = true;

        const load = async () => {
            try {
                const { data } = await api.get('/profiles/me');

                if (!data?.id) throw new Error('Perfil inválido o vacío.');

                if (isMounted) {
                    setProfile(data);
                    setError(null);
                }
            } catch (err: any) {
                if (isMounted) setError('Error de red o servidor');
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        load();

        return () => {
            isMounted = false;
        };
    }, [enabled, user]);

    return { profile, loading, error };
}
