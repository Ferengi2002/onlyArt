import api from './api';


interface ProfilePayload {
    username?: string;
    bio?: string;
    artistType?: string;
    preferredStyles?: string[];
    preferredMediums?: string[];
    generalLocation?: string;
    isPublic?: boolean;
}

export const profileApi = {

    me: () => api.get('/profiles/me'),


    patch: (payload: Partial<ProfilePayload>) => {

        const sanitizedPayload = Object.fromEntries(
            Object.entries(payload).map(([key, value]) => {
                if (typeof value === 'string') {
                    return [key, value.trim().replace(/[<>]/g, '')];
                }
                return [key, value];
            })
        );

        return api.patch('/profiles/me', sanitizedPayload);
    },
};
