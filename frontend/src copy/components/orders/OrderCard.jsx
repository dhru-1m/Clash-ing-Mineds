import React, { useState } from 'react';
import StatusBadge from './StatusBadge';
import { Trash2, CheckCircle2, Play, CircleDot } from 'lucide-react';

const OrderCard = ({ order, actionLabel, nextStatus, onAction, onCancel, readOnly = false }) => {
    const [loading, setLoading] = useState(false);

    const handleAction = async () => {
        setLoading(true);
        await onAction(order._id, nextStatus);
        setLoading(false);
    };

    const handleCancel = async () => {
        if (window.confirm(`Cancel order #${order.orderNumber}?`)) {
            setLoading(true);
            await onAction(order._id, 'cancelled');
            setLoading(false);
        }
    };

    const timeAgo = (date) => {
        const seconds = Math.floor((new Date() - new Date(date)) / 1000);
        if (seconds < 60) return `${seconds}s ago`;
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes}m ago`;
        return `${Math.floor(minutes / 60)}h ago`;
    };

    return (
        <div className="card order-card" style={{
            padding: '1rem',
            marginBottom: '1rem',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            position: 'relative'
        }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ color: 'var(--color-primary)', fontWeight: 800, fontSize: '1.1rem' }}>
                        #{order.orderNumber}
                    </span>
                    <span style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-xs)' }}>
                        {order.tableNumber}
                    </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <StatusBadge status={order.status} />
                    <span style={{ color: 'var(--text-muted)', fontSize: '10px' }}>
                        {timeAgo(order.createdAt)}
                    </span>
                </div>
            </div>

            <div style={{ margin: '0.75rem 0', borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }}>
                {order.items.map((item, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)', marginBottom: '4px' }}>
                        <span>
                            <span style={{ color: 'var(--color-primary)', fontWeight: 600 }}>{item.quantity}×</span> {item.item_name}
                        </span>
                        <span style={{ color: 'var(--text-secondary)' }}>₹{item.line_total || (item.price * item.quantity)}</span>
                    </div>
                ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                <div>
                    <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Total:</div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>₹{order.total_value}</div>
                </div>

                {!readOnly ? (
                    <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                            className="btn btn-sm btn-ghost"
                            onClick={handleCancel}
                            disabled={loading}
                            style={{ color: 'var(--danger)', padding: '6px' }}
                        >
                            <Trash2 size={16} />
                            <span style={{ marginLeft: '4px' }}>Cancel</span>
                        </button>

                        <button
                            className="btn btn-sm btn-primary"
                            onClick={handleAction}
                            disabled={loading}
                            style={{ padding: '6px 12px' }}
                        >
                            {nextStatus === 'confirmed' && <CheckCircle2 size={14} style={{ marginRight: '6px' }} />}
                            {nextStatus === 'preparing' && <Play size={14} style={{ marginRight: '6px' }} />}
                            {nextStatus === 'done' && <CircleDot size={14} style={{ marginRight: '6px' }} />}
                            {actionLabel}
                        </button>
                    </div>
                ) : (
                    <span style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        color: '#22c55e',
                        background: 'rgba(34,197,94,0.1)',
                        border: '1px solid rgba(34,197,94,0.3)',
                        borderRadius: '6px',
                        padding: '4px 10px',
                    }}>
                        ✓ {order.status === 'cancelled' ? 'Cancelled' : 'Completed'}
                    </span>
                )}
            </div>
        </div>
    );
};

export default OrderCard;
