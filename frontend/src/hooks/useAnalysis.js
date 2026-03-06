import { useState, useEffect, useCallback } from 'react';
import api from '../services/api.js';

export const useAnalysis = () => {
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchLatest = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await api.get('/analysis/latest');
            setReport(res.data);
        } catch (err) {
            if (err.response?.status === 404) {
                setReport(null);
            } else {
                setError(err.response?.data?.error || 'Failed to load report');
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchLatest();
    }, [fetchLatest]);

    const uploadAndAnalyze = async (menuFile, salesFile) => {
        setLoading(true);
        setError(null);
        try {
            const formData = new FormData();
            formData.append('menuFile', menuFile);
            formData.append('salesFile', salesFile);
            const res = await api.post('/upload/csv', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            await fetchLatest();
            return res.data;
        } catch (err) {
            setError(err.response?.data?.error || 'Upload failed');
            throw err;
        } finally {
            setLoading(false);
        }
    };

    return { report, loading, error, fetchLatest, uploadAndAnalyze };
};

export default useAnalysis;
