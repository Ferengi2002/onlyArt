import axios from 'axios';
import { getAuth, resetAuth } from '../context/AuthContext';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL + '/v1',
    withCredentials: true,
    timeout: 10_000,
});

api.interceptors.request.use(
    (config) => {
        const { token } = getAuth();
        if (token && typeof token === 'string' && token.length > 10) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);
api.interceptors.response.use(
    (res) => res,
    (err) => {
        const status = err?.response?.status;
        if (status === 401) {
            resetAuth();
        }
        return Promise.reject(err);
    }
);

export default api;
