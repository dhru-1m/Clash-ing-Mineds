import React from 'react';
import { useOrders } from '../context/OrderContext';
import OrderColumn from '../components/orders/OrderColumn';
import { AlertCircle, RefreshCw } from 'lucide-react';

export default function LiveOrders() {
    const { orders, doneOrders, lastUpdated, loading, error, updateStatus, refresh } = useOrders();

    const pending = orders.filter(o => o.status === 'pending');
    const confirmed = orders.filter(o => o.status === 'confirmed');
    const preparing = orders.filter(o => o.status === 'preparing');
    // doneOrders comes pre-filtered from context (status: done or cancelled)

    const formatTime = (date) => {
        if (!date) return '';
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    };

    if (loading && orders.length === 0) {
        return (
            <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div className="skeleton" style={{ height: 40, width: 200 }} />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.5rem', marginTop: '1rem' }}>
                    {[1, 2, 3, 4].map(i => <div key={i} className="skeleton" style={{ height: 500, borderRadius: 'var(--radius-lg)' }} />)}
                </div>
            </div>
        );
    }

    return (
        <div className="animate-fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
                    <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Live Orders</h2>
                    <span style={{
                        background: 'var(--color-primary)',
                        color: 'white',
                        padding: '2px 8px',
                        borderRadius: '12px',
                        fontSize: '12px',
                        fontWeight: 700
                    }}>
                        {orders.length} active
                    </span>
                </div>
                <button
                    onClick={refresh}
                    className="btn btn-ghost"
                    style={{ fontSize: 'var(--text-xs)', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                    <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                    Refresh
                </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2rem' }}>
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                    Updated {formatTime(lastUpdated)} • auto-refreshes every 10s
                </div>
                {error && (
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        color: 'var(--danger)',
                        fontSize: 'var(--text-xs)',
                        background: 'rgba(239,68,68,0.1)',
                        padding: '2px 10px',
                        borderRadius: '4px'
                    }}>
                        <AlertCircle size={12} />
                        {error}
                    </div>
                )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.5rem', alignItems: 'start' }}>
                <OrderColumn
                    title="PENDING"
                    color="yellow"
                    icon="🕒"
                    orders={pending}
                    actionLabel="Confirm Order"
                    nextStatus="confirmed"
                    onAction={updateStatus}
                />
                <OrderColumn
                    title="CONFIRMED"
                    color="blue"
                    icon="✅"
                    orders={confirmed}
                    actionLabel="Start Preparing"
                    nextStatus="preparing"
                    onAction={updateStatus}
                />
                <OrderColumn
                    title="PREPARING"
                    color="orange"
                    icon="🍳"
                    orders={preparing}
                    actionLabel="Mark Done"
                    nextStatus="done"
                    onAction={updateStatus}
                />
                <OrderColumn
                    title="DONE"
                    color="green"
                    icon="🎉"
                    orders={doneOrders}
                    actionLabel={null}
                    nextStatus={null}
                    onAction={() => { }}
                    readOnly={true}
                />
            </div>
        </div>
    );
}
