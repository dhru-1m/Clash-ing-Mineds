import { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api.js';

const AuthContext = createContext(null);

export const useAuth = () => {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Silent refresh on load
    useEffect(() => {
        api.post('/auth/refresh')
            .then(res => {
                window.__accessToken = res.data.accessToken;
                setUser(res.data.user);
            })
            .catch(() => {
                window.__accessToken = null;
                setUser(null);
            })
            .finally(() => setLoading(false));
    }, []);

    const login = async (email, password) => {
        const res = await api.post('/auth/login', { email, password });
        window.__accessToken = res.data.accessToken;
        setUser(res.data.user);
        return res.data;
    };

    const register = async (data) => {
        const res = await api.post('/auth/register', data);
        window.__accessToken = res.data.accessToken;
        setUser(res.data.user);
        return res.data;
    };

    const logout = async () => {
        try { await api.post('/auth/logout'); } catch (e) { /* ignore */ }
        window.__accessToken = null;
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    );
};
