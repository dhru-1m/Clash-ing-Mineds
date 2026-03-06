import { formatCurrency, formatPercent } from '../../utils/formatters.js';
import { TrendingUp, DollarSign, Percent, ArrowUpRight } from 'lucide-react';

export default function RevenueUpliftCard({ summary }) {
    if (!summary) return null;

    const kpis = [
        { label: 'Total Revenue', value: formatCurrency(summary.total_revenue), icon: DollarSign, color: 'var(--text-primary)' },
        { label: 'Total Profit', value: formatCurrency(summary.total_profit), icon: TrendingUp, color: 'var(--success)' },
        { label: 'Avg Margin', value: formatPercent(summary.avg_margin_pct), icon: Percent, color: 'var(--accent-text)' },
        { label: 'Potential Uplift', value: formatCurrency(summary.potential_monthly_uplift) + '/mo', icon: ArrowUpRight, color: 'var(--pop)' },
    ];

    return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            {kpis.map((k, i) => (
                <div key={i} className="kpi-card">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span className="kpi-label">{k.label}</span>
                        <k.icon size={18} color={k.color} style={{ opacity: 0.6 }} />
                    </div>
                    <div className="kpi-value" style={{ color: k.color }}>{k.value}</div>
                </div>
            ))}
        </div>
    );
}
