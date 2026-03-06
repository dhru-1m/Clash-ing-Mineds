import React from 'react';
import OrderCard from './OrderCard';

const OrderColumn = ({ title, color, orders, icon, actionLabel, nextStatus, onAction, readOnly = false }) => {
    const colorMap = {
        yellow: '#f59e0b',
        blue: '#38bdf8',
        orange: '#f97316',
        green: '#22c55e'
    };


    const accentColor = colorMap[color] || colorMap.orange;

    return (
        <div className="order-column" style={{
            flex: 1,
            minWidth: '300px',
            background: 'rgba(255,255,255,0.02)',
            borderRadius: 'var(--radius-lg)',
            padding: '1rem',
            border: '1px solid var(--border)'
        }}>
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1.25rem',
                paddingBottom: '0.75rem',
                borderBottom: `2px solid ${accentColor}33`
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '1.2rem' }}>{icon}</span>
                    <h3 style={{
                        fontSize: '0.85rem',
                        fontWeight: 800,
                        color: accentColor,
                        letterSpacing: '1px'
                    }}>
                        {title}
                    </h3>
                </div>
                <span style={{
                    background: 'var(--bg-elevated)',
                    padding: '2px 8px',
                    borderRadius: '10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    border: '1px solid var(--border)'
                }}>
                    {orders.length}
                </span>
            </div>

            <div className="order-list" style={{ minHeight: '500px' }}>
                {orders.length === 0 ? (
                    <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '200px',
                        color: 'var(--text-muted)',
                        fontSize: 'var(--text-xs)',
                        background: 'rgba(255,255,255,0.01)',
                        borderRadius: 'var(--radius-md)',
                        border: '1px dashed var(--border)'
                    }}>
                        <span>No orders here</span>
                    </div>
                ) : (
                    orders.map(order => (
                        <OrderCard
                            key={order._id}
                            order={order}
                            actionLabel={actionLabel}
                            nextStatus={nextStatus}
                            onAction={onAction}
                            readOnly={readOnly}
                        />
                    ))
                )}
            </div>
        </div>
    );
};

export default OrderColumn;
