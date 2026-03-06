import { useState } from 'react';
import { formatCurrency, formatPercent, getLabelColor, getLabelBadgeClass } from '../../utils/formatters.js';
import { ChevronDown, ChevronUp, TrendingUp, Target, BarChart3 } from 'lucide-react';

const TECHNIQUE_ICONS = {
    'rule_based': Target,
    'market_benchmark': BarChart3,
    'dynamic_window': TrendingUp,
};

export default function PriceRecommendations({ pricing = [] }) {
    const [expandedIdx, setExpandedIdx] = useState(null);

    if (!pricing.length) {
        return (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                No pricing recommendations available.
            </div>
        );
    }

    const totalUplift = pricing.reduce((sum, p) => sum + (p.estimated_monthly_uplift || 0), 0);

    return (
        <div className="animate-fade-in">
            {/* Summary */}
            <div style={{ marginBottom: '1.5rem' }}>
                <p style={{ color: 'var(--accent)', fontSize: 'var(--text-sm)', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '8px' }}>
                    Price Optimization
                </p>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-3xl)', marginBottom: '0.5rem' }}>
                    Pricing Recommendations
                </h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>
                    {pricing.length} items analyzed · Total projected uplift: <span style={{ color: 'var(--accent-text)', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{formatCurrency(totalUplift)}/mo</span>
                </p>
            </div>

            {/* Table */}
            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Item</th>
                            <th>Current Price</th>
                            <th>Recommended</th>
                            <th>Change</th>
                            <th>Est. Uplift</th>
                            <th>Label</th>
                            <th style={{ width: 40 }}></th>
                        </tr>
                    </thead>
                    <tbody>
                        {pricing.map((item, i) => {
                            const rec = item.recommended_price || item.strategies?.[0]?.new_price || item.current_price;
                            const change = rec - item.current_price;
                            const changePct = item.current_price > 0 ? (change / item.current_price) * 100 : 0;

                            return (
                                <>
                                    <tr key={i} style={{ cursor: 'pointer' }} onClick={() => setExpandedIdx(expandedIdx === i ? null : i)}>
                                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.item_name}</td>
                                        <td style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(item.current_price)}</td>
                                        <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-text)' }}>{formatCurrency(rec)}</td>
                                        <td>
                                            <span style={{
                                                color: change > 0 ? 'var(--success)' : change < 0 ? 'var(--danger)' : 'var(--text-muted)',
                                                fontFamily: 'var(--font-mono)', fontWeight: 600
                                            }}>
                                                {change > 0 ? '+' : ''}{formatCurrency(change)} ({changePct.toFixed(1)}%)
                                            </span>
                                        </td>
                                        <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--success)', fontWeight: 600 }}>
                                            {formatCurrency(item.estimated_monthly_uplift || 0)}/mo
                                        </td>
                                        <td><span className={`badge ${getLabelBadgeClass(item.label)}`}>{item.label}</span></td>
                                        <td style={{ color: 'var(--text-muted)' }}>
                                            {expandedIdx === i ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                        </td>
                                    </tr>
                                    {expandedIdx === i && item.strategies && (
                                        <tr key={`exp-${i}`}>
                                            <td colSpan={7} style={{ padding: '1rem', background: 'var(--bg-elevated)' }}>
                                                <p style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                                                    Strategy Breakdown
                                                </p>
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '0.75rem' }}>
                                                    {item.strategies.map((s, j) => {
                                                        const Icon = TECHNIQUE_ICONS[s.technique] || Target;
                                                        return (
                                                            <div key={j} style={{
                                                                padding: '1rem', borderRadius: 'var(--radius-md)',
                                                                background: 'var(--bg-surface)', border: '1px solid var(--border)'
                                                            }}>
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                                                    <Icon size={16} color="var(--accent)" />
                                                                    <span style={{ fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--text-primary)', textTransform: 'capitalize' }}>
                                                                        {s.technique?.replace(/_/g, ' ')}
                                                                    </span>
                                                                </div>
                                                                <p style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-lg)', fontWeight: 700, color: 'var(--accent-text)', marginBottom: '0.25rem' }}>
                                                                    {formatCurrency(s.new_price)}
                                                                </p>
                                                                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                                                                    {s.rationale || 'Based on analysis of margins and market position.'}
                                                                </p>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
