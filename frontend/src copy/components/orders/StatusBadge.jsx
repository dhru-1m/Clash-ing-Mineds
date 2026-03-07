import React from 'react';

const colors = {
    pending: { bg: '#2d2000', text: '#f59e0b', border: '#f59e0b' },
    confirmed: { bg: '#001a2d', text: '#38bdf8', border: '#38bdf8' },
    preparing: { bg: '#2d1200', text: '#f97316', border: '#f97316' },
    done: { bg: '#002d0f', text: '#22c55e', border: '#22c55e' }
};

const StatusBadge = ({ status }) => {
    const style = colors[status.toLowerCase()] || colors.pending;

    return (
        <span style={{
            backgroundColor: style.bg,
            color: style.text,
            border: `1px solid ${style.border}`,
            padding: '2px 8px',
            borderRadius: '12px',
            fontSize: '11px',
            fontWeight: 600,
            textTransform: 'capitalize',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px'
        }}>
            {status === 'pending' && <span>🕒</span>}
            {status === 'confirmed' && <span>✅</span>}
            {status === 'preparing' && <span>👨‍🍳</span>}
            {status}
        </span>
    );
};

export default StatusBadge;
