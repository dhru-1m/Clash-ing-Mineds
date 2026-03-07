import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api.js';
import { ShoppingBag, CheckCircle, Clock, TrendingUp, RefreshCw } from 'lucide-react';

export default function LiveOrderStats() {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchStats = useCallback(async () => {
        try {
            // Fetch live (active) orders
            const [liveRes, historyRes] = await Promise.all([
                api.get('/orders/live'),
                api.get('/orders/history'),
            ]);

            const active = liveRes.data || [];
            const history = historyRes.data || [];
            const done = history.filter(o => o.status === 'done');
            const all = [...active, ...done];

            const totalRevenue = done.reduce((s, o) => s + (o.total_value || 0), 0);
            const avgOrderValue = done.length > 0 ? totalRevenue / done.length : 0;

            setStats({
                active: active.length,
                completed: done.length,
                total: all.length,
                revenue: totalRevenue,
                avgOrderValue,
                pending: active.filter(o => o.status === 'pending').length,
                preparing: active.filter(o => o.status === 'preparing').length,
            });
        } catch (e) {
            console.error('Failed to fetch order stats:', e);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchStats();
        // Note: no auto-interval — stats refresh only on page load or manual button click
        // This prevents the overview KPIs from changing while an admin is reviewing analysis
    }, [fetchStats]);

    if (loading) {
        return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
                {[1, 2, 3, 4].map(i => (
                    <div key={i} className="skeleton" style={{ height: 90, borderRadius: 'var(--radius-lg)' }} />
                ))}
            </div>
        );
    }

    if (!stats) return null;

    const tiles = [
        {
            label: 'Active Orders',
            value: stats.active,
            icon: Clock,
            color: '#f59e0b',
            bg: 'rgba(245,158,11,0.1)',
            sub: `${stats.pending} pending · ${stats.preparing} preparing`,
        },
        {
            label: 'Completed Today',
            value: stats.completed,
            icon: CheckCircle,
            color: '#22c55e',
            bg: 'rgba(34,197,94,0.1)',
            sub: `out of ${stats.total} total orders`,
        },
        {
            label: 'Today\'s Revenue',
            value: `₹${Math.round(stats.revenue).toLocaleString('en-IN')}`,
            icon: TrendingUp,
            color: '#38bdf8',
            bg: 'rgba(56,189,248,0.1)',
            sub: `from completed orders`,
        },
        {
            label: 'Avg. Order Value',
            value: `₹${Math.round(stats.avgOrderValue)}`,
            icon: ShoppingBag,
            color: '#E8972C',
            bg: 'rgba(232,151,44,0.1)',
            sub: stats.completed > 0 ? `across ${stats.completed} orders` : 'no orders yet',
        },
    ];

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-base)', fontWeight: 700 }}>
                    🍽️ Live Order Stats
                </h3>
                <button
                    onClick={fetchStats}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px' }}
                >
                    <RefreshCw size={12} /> refresh
                </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
                {tiles.map((t, i) => (
                    <div key={i} className="card" style={{
                        padding: '1rem 1.25rem',
                        background: t.bg,
                        border: `1px solid ${t.color}33`,
                        borderRadius: 'var(--radius-lg)',
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                            <div style={{ fontSize: '10px', fontWeight: 600, color: t.color, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                {t.label}
                            </div>
                            <t.icon size={16} color={t.color} />
                        </div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: t.color, fontFamily: 'var(--font-mono)', marginBottom: '0.25rem' }}>
                            {t.value}
                        </div>
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                            {t.sub}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
