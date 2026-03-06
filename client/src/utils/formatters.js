export const formatCurrency = (val) => {
    if (val == null || isNaN(val)) return '₹0';
    return '₹' + Number(val).toLocaleString('en-IN', { maximumFractionDigits: 0 });
};

export const formatPercent = (val) => {
    if (val == null || isNaN(val)) return '0%';
    return Number(val).toFixed(1) + '%';
};

export const formatNumber = (val) => {
    if (val == null || isNaN(val)) return '0';
    return Number(val).toLocaleString('en-IN');
};

export const getLabelColor = (label) => {
    switch (label) {
        case 'Star': return 'var(--label-star)';
        case 'Hidden Gem': return 'var(--label-gem)';
        case 'Risk Item': return 'var(--label-risk)';
        case 'Dead Weight': return 'var(--label-dead)';
        default: return 'var(--text-muted)';
    }
};

export const getLabelBadgeClass = (label) => {
    switch (label) {
        case 'Star': return 'badge-star';
        case 'Hidden Gem': return 'badge-gem';
        case 'Risk Item': return 'badge-risk';
        case 'Dead Weight': return 'badge-dead';
        default: return '';
    }
};

export const formatDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
};
