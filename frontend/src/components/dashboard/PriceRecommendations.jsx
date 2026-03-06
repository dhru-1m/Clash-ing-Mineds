import { useState, useEffect, useCallback } from 'react';
import { formatCurrency, getLabelBadgeClass } from '../../utils/formatters.js';
import { ChevronDown, ChevronUp, TrendingUp, Target, BarChart3, CheckCircle, RotateCcw, Loader } from 'lucide-react';
import api from '../../services/api.js';

const TECHNIQUE_ICONS = {
    'rule_based': Target,
    'market_benchmark': BarChart3,
    'dynamic_window': TrendingUp,
};

const LABEL_STRATEGY = {
    'Star': { action: '📈 Raise price — high demand, high margin. Customers already love it.', direction: 'up' },
    'Hidden Gem': { action: '🔖 Raise slightly — under-priced relative to its value.', direction: 'up' },
    'Risk Item': { action: '⬇️ Lower price — reduce barrier to trial.', direction: 'down' },
    'Dead Weight': { action: '🪓 Significant discount or bundle — needs demand stimulus.', direction: 'down' },
};

export default function PriceRecommendations({ pricing = [] }) {
    const [expandedIdx, setExpandedIdx] = useState(null);
    // Map of item_name → { menuItemId, newPrice } for applied items
    const [approvedMap, setApprovedMap] = useState({});
    const [loadingItem, setLoadingItem] = useState(null);
    const [toasts, setToasts] = useState({});

    // Load already-approved pricing on mount
    useEffect(() => {
        api.get('/dashboard/pricing/approved').then(res => {
            const map = {};
            for (const item of res.data) {
                map[item.item_name] = { menuItemId: item._id, newPrice: item.selling_price };
            }
            setApprovedMap(map);
        }).catch(() => { });
    }, []);

    const showToast = (key, msg, type = 'success') => {
        setToasts(prev => ({ ...prev, [key]: { msg, type } }));
        setTimeout(() => setToasts(prev => { const n = { ...prev }; delete n[key]; return n; }), 4000);
    };

    const handleApprove = async (item, recommendedPrice) => {
        setLoadingItem(item.item_name);
        try {
            const resp = await api.post('/dashboard/pricing/approve', {
                item_name: item.item_name,
                new_price: recommendedPrice,
                label: item.label,
            });
            setApprovedMap(prev => ({
                ...prev,
                [item.item_name]: { menuItemId: resp.data.item?._id, newPrice: recommendedPrice }
            }));
            showToast(item.item_name, `✅ Price updated to ${formatCurrency(recommendedPrice)} — live in customer menu now.`);
        } catch (e) {
            showToast(item.item_name, '❌ ' + (e.response?.data?.error || 'Failed to apply price'), 'error');
        } finally {
            setLoadingItem(null);
        }
    };

    const handleRevert = async (item) => {
        const approved = approvedMap[item.item_name];
        if (!approved) return;
        setLoadingItem(item.item_name);
        try {
            await api.delete(`/dashboard/pricing/approved/${approved.menuItemId}`);
            setApprovedMap(prev => { const n = { ...prev }; delete n[item.item_name]; return n; });
            showToast(item.item_name, `↩️ Reverted "${item.item_name}" to original price.`);
        } catch (e) {
            showToast(item.item_name, '❌ ' + (e.response?.data?.error || 'Failed to revert'), 'error');
        } finally {
            setLoadingItem(null);
        }
    };

    if (!pricing.length) {
        return <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>No pricing recommendations available.</div>;
    }

    const totalUplift = pricing.reduce((sum, p) => sum + (p.estimated_monthly_uplift || 0), 0);
    const appliedCount = Object.keys(approvedMap).length;

    return (
        <div className="animate-fade-in">
            {/* Header */}
            <div style={{ marginBottom: '1.5rem' }}>
                <p style={{ color: 'var(--accent)', fontSize: 'var(--text-sm)', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '8px' }}>Price Optimization</p>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-3xl)', marginBottom: '0.5rem' }}>Pricing Recommendations</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>
                    {pricing.length} items analyzed · Total projected uplift: <span style={{ color: 'var(--accent-text)', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{formatCurrency(totalUplift)}/mo</span>
                    {appliedCount > 0 && <span style={{ marginLeft: '12px', color: '#22c55e', fontWeight: 600 }}>· {appliedCount} price{appliedCount > 1 ? 's' : ''} applied ✓</span>}
                </p>
            </div>

            {/* Label guide */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '1.5rem' }}>
                {Object.entries(LABEL_STRATEGY).map(([label, info]) => (
                    <div key={label} style={{ padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                        <span className={`badge ${getLabelBadgeClass(label)}`} style={{ marginBottom: '6px', display: 'inline-block' }}>{label}</span>
                        <p style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.4 }}>{info.action}</p>
                    </div>
                ))}
            </div>

            {/* Table */}
            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Item</th>
                            <th>Current</th>
                            <th>Recommended</th>
                            <th>Change</th>
                            <th>Est. Uplift</th>
                            <th>Label</th>
                            <th style={{ width: 160, textAlign: 'center' }}>Action</th>
                            <th style={{ width: 32 }}></th>
                        </tr>
                    </thead>
                    <tbody>
                        {pricing.map((item, i) => {
                            const rec = item.recommended_price || item.strategies?.[0]?.new_price || item.current_price;
                            const change = rec - item.current_price;
                            const changePct = item.current_price > 0 ? (change / item.current_price) * 100 : 0;
                            const isApproved = !!approvedMap[item.item_name];
                            const isLoading = loadingItem === item.item_name;
                            const appliedPrice = approvedMap[item.item_name]?.newPrice;
                            const toast = toasts[item.item_name];

                            return (
                                <>
                                    <tr key={i} style={{
                                        background: isApproved ? 'rgba(34,197,94,0.04)' : 'transparent',
                                        borderLeft: isApproved ? '3px solid #22c55e' : '3px solid transparent',
                                    }}>
                                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                            {item.item_name}
                                            {isApproved && <span style={{ marginLeft: '6px', fontSize: '10px', color: '#22c55e', fontWeight: 700 }}>UPDATED</span>}
                                        </td>
                                        <td style={{ fontFamily: 'var(--font-mono)', textDecoration: isApproved ? 'line-through' : 'none', color: isApproved ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                                            {formatCurrency(item.current_price)}
                                        </td>
                                        <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: isApproved ? '#22c55e' : 'var(--accent-text)' }}>
                                            {isApproved ? formatCurrency(appliedPrice) : formatCurrency(rec)}
                                            {isApproved && <span style={{ marginLeft: '4px', fontSize: '10px' }}>✓</span>}
                                        </td>
                                        <td>
                                            <span style={{ color: change > 0 ? 'var(--success)' : change < 0 ? 'var(--danger)' : 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                                                {change > 0 ? '+' : ''}{formatCurrency(change)} ({changePct.toFixed(1)}%)
                                            </span>
                                        </td>
                                        <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--success)', fontWeight: 600 }}>
                                            {formatCurrency(item.estimated_monthly_uplift || 0)}/mo
                                        </td>
                                        <td><span className={`badge ${getLabelBadgeClass(item.label)}`}>{item.label}</span></td>
                                        <td style={{ textAlign: 'center' }}>
                                            {isApproved ? (
                                                <button
                                                    onClick={() => handleRevert(item)}
                                                    disabled={isLoading}
                                                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 10px', borderRadius: 'var(--radius-md)', border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.08)', color: '#ef4444', fontSize: '11px', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
                                                >
                                                    {isLoading ? <Loader size={11} /> : <RotateCcw size={11} />}
                                                    Revert
                                                </button>
                                            ) : (
                                                <button
                                                    onClick={() => handleApprove(item, rec)}
                                                    disabled={isLoading}
                                                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 12px', borderRadius: 'var(--radius-md)', border: '1px solid rgba(34,197,94,0.35)', background: 'rgba(34,197,94,0.1)', color: '#22c55e', fontSize: '11px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
                                                >
                                                    {isLoading ? <Loader size={11} /> : <CheckCircle size={11} />}
                                                    Apply Price
                                                </button>
                                            )}
                                        </td>
                                        <td style={{ color: 'var(--text-muted)', cursor: 'pointer' }} onClick={() => setExpandedIdx(expandedIdx === i ? null : i)}>
                                            {expandedIdx === i ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                        </td>
                                    </tr>

                                    {/* Toast row */}
                                    {toast && (
                                        <tr key={`toast-${i}`}>
                                            <td colSpan={8} style={{ padding: '4px 12px', background: toast.type === 'error' ? 'rgba(239,68,68,0.06)' : 'rgba(34,197,94,0.06)' }}>
                                                <span style={{ fontSize: '12px', color: toast.type === 'error' ? '#ef4444' : '#22c55e' }}>{toast.msg}</span>
                                            </td>
                                        </tr>
                                    )}

                                    {/* Expanded strategies */}
                                    {expandedIdx === i && item.strategies && (
                                        <tr key={`exp-${i}`}>
                                            <td colSpan={8} style={{ padding: '1rem', background: 'var(--bg-elevated)' }}>
                                                <p style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>Strategy Breakdown</p>
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '0.75rem' }}>
                                                    {item.strategies.map((s, j) => {
                                                        const Icon = TECHNIQUE_ICONS[s.technique] || Target;
                                                        return (
                                                            <div key={j} style={{ padding: '1rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                                                    <Icon size={16} color="var(--accent)" />
                                                                    <span style={{ fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--text-primary)', textTransform: 'capitalize' }}>{s.technique?.replace(/_/g, ' ')}</span>
                                                                </div>
                                                                <p style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-lg)', fontWeight: 700, color: 'var(--accent-text)', marginBottom: '0.25rem' }}>{formatCurrency(s.new_price)}</p>
                                                                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', lineHeight: 1.5 }}>{s.rationale || 'Based on analysis of margins and market position.'}</p>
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
