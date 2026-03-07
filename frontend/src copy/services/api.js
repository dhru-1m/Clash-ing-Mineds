import axios from 'axios';

const api = axios.create({
    baseURL: '/api',
    withCredentials: true
});

// Request interceptor — attach access token
api.interceptors.request.use((config) => {
    const token = window.__accessToken;
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Response interceptor — auto-refresh on 401
api.interceptors.response.use(
    (res) => res,
    async (err) => {
        const originalRequest = err.config;
        // Don't retry refresh/login/register requests to prevent infinite loops
        if (
            err.response?.status === 401 &&
            !originalRequest._retry &&
            !originalRequest.url?.includes('/auth/refresh') &&
            !originalRequest.url?.includes('/auth/login') &&
            !originalRequest.url?.includes('/auth/register')
        ) {
            originalRequest._retry = true;
            try {
                const res = await api.post('/auth/refresh');
                const { accessToken } = res.data;
                window.__accessToken = accessToken;
                originalRequest.headers.Authorization = `Bearer ${accessToken}`;
                return api(originalRequest);
            } catch (refreshErr) {
                window.__accessToken = null;
                // Don't redirect here — let AuthContext handle navigation
                return Promise.reject(refreshErr);
            }
        }
        return Promise.reject(err);
    }
);

export default api;
