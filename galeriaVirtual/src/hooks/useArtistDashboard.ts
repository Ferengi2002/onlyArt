import { useEffect, useState } from 'react';
import {
    type ArtworkCard,
    fetchMyArtistProfile,
    fetchPublicArtworks
} from '../services/artistApi';
import { useAuth } from '../context/AuthContext';

type ArtistProfile = {
    id: string;
    username: string;
    bio: string;
    artistType: string;
    generalLocation?: string;
    preferredStyles: string[];
    preferredMediums: string[];
    isPublic: boolean;
    userReference: string;
};

export const useArtistDashboard = () => {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [profile, setProfile] = useState<ArtistProfile | null>(null);
    const [artworks, setArtworks] = useState<ArtworkCard[]>([]);

    useEffect(() => {
        if (!user?.uuid) return;

        let mounted = true;

        const load = async () => {
            try {
                const [prof, arts] = await Promise.all([
                    fetchMyArtistProfile(user),
                    fetchPublicArtworks()
                ]);

                if (!mounted) return;

                setProfile(prof);
                setArtworks(arts);
            } catch (err: any) {
                if (!mounted) return;
                const message = err?.response?.data?.message || err?.message || 'Error desconocido';
                setError(`Dashboard Error: ${message}`);
            } finally {
                if (mounted) setLoading(false);
            }
        };

        load();

        return () => {
            mounted = false;
        };
    }, [user]);

    return { loading, error, profile, artworks };
};
