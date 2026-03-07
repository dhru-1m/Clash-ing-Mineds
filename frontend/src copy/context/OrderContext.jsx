import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const OrderContext = createContext();

export const useOrders = () => useContext(OrderContext);

export const OrderProvider = ({ children }) => {
    const [orders, setOrders] = useState([]);
    const [doneOrders, setDoneOrders] = useState([]);
    const [lastUpdated, setLastUpdated] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchLiveOrders = useCallback(async () => {
        try {
            // Fetch active orders (pending/confirmed/preparing)
            const liveRes = await api.get('/orders/live');
            setOrders(liveRes.data);

            // Fetch recently completed/cancelled orders (limit to last few)
            const historyRes = await api.get('/orders/history');
            // Show only the latest 10 done orders
            setDoneOrders((historyRes.data || []).slice(0, 10));

            setLastUpdated(new Date());
            setError(null);
        } catch (err) {
            console.error('Failed to fetch live orders:', err);
            setError('Connection lost — retrying...');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchLiveOrders();
        const interval = setInterval(fetchLiveOrders, 10000);
        return () => clearInterval(interval);
    }, [fetchLiveOrders]);

    const updateStatus = async (orderId, newStatus) => {
        try {
            await api.patch(`/orders/${orderId}/status`, { status: newStatus });
            await fetchLiveOrders();
            return { success: true };
        } catch (err) {
            console.error('Failed to update status:', err);
            return { success: false, error: err.response?.data?.error || 'Failed to update status' };
        }
    };

    const value = {
        orders,
        doneOrders,
        lastUpdated,
        loading,
        error,
        updateStatus,
        refresh: fetchLiveOrders
    };

    return (
        <OrderContext.Provider value={value}>
            {children}
        </OrderContext.Provider>
    );
};
