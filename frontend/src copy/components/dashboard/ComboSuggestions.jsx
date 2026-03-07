import { useState, useEffect, useCallback } from 'react';
import { TrendingUp, Package, ChevronDown, ChevronUp, CheckCircle, Trash2, Loader } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters.js';
import api from '../../services/api.js';

const STRENGTH_CONFIG = {
    strong: { label: 'Strong Pair', color: 'var(--success)', bg: 'var(--success-subtle)', icon: '🔥', bar: '90%' },
    moderate: { label: 'Moderate Pair', color: 'var(--warning)', bg: 'var(--warning-subtle)', icon: '✨', bar: '60%' },
    weak: { label: 'Weak Pair', color: 'var(--text-muted)', bg: 'var(--bg-elevated)', icon: '💡', bar: '30%' },
};

const LABEL_CONFIG = {
    'Star': { icon: '⭐', color: 'var(--label-star)', bg: 'var(--accent-subtle)' },
    'Hidden Gem': { icon: '💎', color: 'var(--label-gem)', bg: 'var(--pop-subtle)' },
    'Risk Item': { icon: '⚠️', color: 'var(--label-risk)', bg: 'var(--warning-subtle)' },
    'Dead Weight': { icon: '❌', color: 'var(--label-dead)', bg: 'var(--bg-elevated)' },
};

const ItemPill = ({ item }) => {
    const lc = LABEL_CONFIG[item.label] || LABEL_CONFIG['Dead Weight'];
    return (
        <div style={{ flex: 1, padding: '12px', background: 'var(--bg-surface)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', textAlign: 'center' }}>
            <div style={{ fontSize: '20px', marginBottom: '4px' }}>{lc.icon}</div>
            <p style={{ fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--text-primary)', marginBottom: '2px' }}>{item.item_name}</p>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: '6px' }}>{formatCurrency(item.selling_price)}</p>
            <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 'var(--radius-xl)', background: lc.bg, color: lc.color, fontSize: '10px', fontWeight: 700 }}>{item.label}</span>
        </div>
    );
};

const PricingBlock = ({ pricing }) => (
    <div style={{ padding: '16px', background: 'var(--accent-subtle)', border: '1px solid var(--accent)', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{ flex: 1, textAlign: 'center' }}>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: '2px' }}>Normal Price</p>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xl)', color: 'var(--text-secondary)', textDecoration: 'line-through', textDecorationColor: 'var(--danger)' }}>{formatCurrency(pricing.normal_price)}</p>
        </div>
        <div style={{ padding: '8px 16px', borderRadius: 'var(--radius-xl)', background: 'var(--accent)', color: '#fff', fontWeight: 700, fontSize: 'var(--text-sm)', whiteSpace: 'nowrap' }}>
            Save {formatCurrency(pricing.customer_saving)}
        </div>
        <div style={{ flex: 1, textAlign: 'center' }}>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: '2px' }}>Combo Price</p>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-2xl)', fontWeight: 700, color: 'var(--success)' }}>{formatCurrency(pricing.combo_price)}</p>
        </div>
    </div>
);

const StatCell = ({ label, value, sub, color }) => (
    <div style={{ padding: '12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', textAlign: 'center' }}>
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-lg)', fontWeight: 700, color: color || 'var(--text-primary)', marginBottom: '2px' }}>{value}</p>
        <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', fontWeight: 500, marginBottom: '1px' }}>{label}</p>
        <p style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{sub}</p>
    </div>
);

const ExpandedDetail = ({ combo }) => (
    <div style={{ marginTop: '16px', borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
        <p style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginBottom: '12px' }}>Item-level breakdown</p>
        {combo.items.map(item => (
            <div key={item.item_name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', marginBottom: '8px' }}>
                <div>
                    <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 'var(--text-sm)' }}>{item.item_name}</p>
                    <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{item.category}</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                    <p style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>{formatCurrency(item.selling_price)}</p>
                    <p style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', color: 'var(--success)' }}>
                        {formatCurrency(item.contribution_margin)} margin ({item.selling_price > 0 ? ((item.contribution_margin / item.selling_price) * 100).toFixed(1) : 0}%)
                    </p>
                </div>
            </div>
        ))}
        <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'var(--pop-subtle)', border: '1px solid var(--pop)', marginTop: '4px' }}>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--pop)', fontWeight: 600 }}>
                💡 Combined margin at combo price: {formatCurrency(combo.pricing.combo_margin)} ({combo.pricing.combo_margin_pct?.toFixed(1)}%) — still profitable after discount.
            </p>
        </div>
    </div>
);

// ── Combo Card with Approve/Revoke ──────────────────────────────────────────
const ComboCard = ({ combo, isExpanded, onToggle, index, approvedId, onApprove, onRevoke }) => {
    const strength = STRENGTH_CONFIG[combo.strength] || STRENGTH_CONFIG.weak;
    const [loading, setLoading] = useState(false);
    const [toast, setToast] = useState(null);
    const isApproved = !!approvedId;

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3000);
    };

    const handleApprove = async () => {
        setLoading(true);
        try {
            const resp = await api.post('/combos/approve', {
                combo_name: combo.combo_name,
                items: combo.items,
                combo_price: combo.pricing?.combo_price,
                category: 'Combo',
            });
            onApprove(combo.combo_name, resp.data.menuItem?._id);
            showToast('✅ Added to menu! Customers can now order this combo.');
        } catch (e) {
            showToast('❌ ' + (e.response?.data?.error || 'Failed to approve combo'), 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleRevoke = async () => {
        if (!window.confirm(`Remove "${combo.combo_name}" from the customer menu?`)) return;
        setLoading(true);
        try {
            await api.delete(`/combos/approved/${approvedId}`);
            onRevoke(combo.combo_name);
            showToast('🗑️ Removed from menu.');
        } catch (e) {
            showToast('❌ ' + (e.response?.data?.error || 'Failed to revoke'), 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="combo-card-enter" style={{
            background: 'var(--bg-surface)', border: isApproved ? '1px solid rgba(34,197,94,0.4)' : '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)', overflow: 'hidden',
            boxShadow: isApproved ? '0 0 0 2px rgba(34,197,94,0.1)' : 'var(--shadow-sm)',
            transition: 'var(--transition)', animationDelay: `${index * 60}ms`
        }}>
            <div style={{ height: '4px', background: isApproved ? 'linear-gradient(90deg, #22c55e, #86efac)' : combo.items.some(i => i.label === 'Hidden Gem') ? 'linear-gradient(90deg, var(--pop), var(--accent))' : 'linear-gradient(90deg, var(--accent), var(--accent-hover))' }} />

            <div style={{ padding: '24px' }}>
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '20px' }}>
                    <div>
                        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-xl)', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>{combo.combo_name}</h3>
                        <p style={{ color: 'var(--text-muted)', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)' }}>
                            Ordered together {combo.stats.co_occurrence_count}× in dataset
                        </p>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0 }}>
                        {isApproved && (
                            <span style={{ padding: '4px 10px', borderRadius: 'var(--radius-xl)', background: 'rgba(34,197,94,0.15)', color: '#22c55e', fontSize: '11px', fontWeight: 700, border: '1px solid rgba(34,197,94,0.3)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <CheckCircle size={12} /> On Menu
                            </span>
                        )}
                        <span style={{ padding: '4px 12px', borderRadius: 'var(--radius-xl)', background: strength.bg, color: strength.color, fontSize: 'var(--text-xs)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            {strength.icon} {strength.label}
                        </span>
                    </div>
                </div>

                {/* Item pair */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', marginBottom: '20px' }}>
                    <ItemPill item={combo.items[0]} />
                    <div style={{ textAlign: 'center', flex: 'none' }}>
                        <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--bg-surface)', border: '2px solid var(--border-strong)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', color: 'var(--text-muted)', margin: '0 auto 4px' }}>+</div>
                        <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{Math.round(combo.stats.confidence * 100)}% co-buy</p>
                    </div>
                    <ItemPill item={combo.items[1]} />
                </div>

                <PricingBlock pricing={combo.pricing} />

                {/* Stats */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginTop: '16px' }}>
                    <StatCell label="Confidence" value={`${Math.round(combo.stats.confidence * 100)}%`} sub="co-purchase rate" />
                    <StatCell label="Lift Score" value={combo.stats.lift.toFixed(1) + '×'} sub={combo.stats.lift >= 2 ? 'highly correlated' : 'correlated'} color={combo.stats.lift >= 2 ? 'var(--success)' : 'var(--text-primary)'} />
                    <StatCell label="Est. Uplift" value={formatCurrency(combo.stats.projected_monthly_uplift)} sub="projected / month" color="var(--accent-text)" />
                </div>

                {/* Confidence bar */}
                <div style={{ marginTop: '16px' }}>
                    <div style={{ height: '4px', background: 'var(--border)', borderRadius: '2px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${Math.round(combo.stats.confidence * 100)}%`, background: 'linear-gradient(90deg, var(--accent), var(--pop))', borderRadius: '2px' }} />
                    </div>
                </div>

                {/* Toast */}
                {toast && (
                    <div style={{ marginTop: '12px', padding: '8px 12px', borderRadius: 'var(--radius-md)', background: toast.type === 'error' ? 'rgba(239,68,68,0.1)' : 'rgba(34,197,94,0.1)', border: `1px solid ${toast.type === 'error' ? 'rgba(239,68,68,0.3)' : 'rgba(34,197,94,0.3)'}`, fontSize: '13px', color: toast.type === 'error' ? '#ef4444' : '#22c55e' }}>
                        {toast.msg}
                    </div>
                )}

                {/* Actions */}
                <div style={{ display: 'flex', gap: '10px', marginTop: '18px', alignItems: 'center' }}>
                    <button onClick={onToggle} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-muted)', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        {isExpanded ? 'Hide detail' : 'See item breakdown'}
                    </button>

                    <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
                        {isApproved ? (
                            <button onClick={handleRevoke} disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: 'var(--radius-md)', border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.08)', color: '#ef4444', fontSize: 'var(--text-sm)', fontWeight: 600, cursor: 'pointer' }}>
                                {loading ? <Loader size={14} className="animate-spin" /> : <Trash2 size={14} />}
                                Remove from Menu
                            </button>
                        ) : (
                            <button onClick={handleApprove} disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: 'var(--radius-md)', border: '1px solid rgba(34,197,94,0.3)', background: 'rgba(34,197,94,0.1)', color: '#22c55e', fontSize: 'var(--text-sm)', fontWeight: 700, cursor: 'pointer' }}>
                                {loading ? <Loader size={14} className="animate-spin" /> : <CheckCircle size={14} />}
                                Approve & Add to Menu
                            </button>
                        )}
                    </div>
                </div>

                {isExpanded && <ExpandedDetail combo={combo} />}
            </div>
        </div>
    );
};

const CombosSummaryRow = ({ summary }) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        {[
            { label: 'Combos Found', value: summary?.total_combos_found || 0, color: 'var(--text-primary)' },
            { label: 'Strong Pairs', value: summary?.strong_combos || 0, color: 'var(--success)' },
            { label: 'Projected Uplift', value: formatCurrency(summary?.total_projected_uplift || 0) + '/mo', color: 'var(--accent-text)' },
            { label: 'Top Pair', value: summary?.most_frequent_pair || '—', color: 'var(--pop)' },
        ].map(stat => (
            <div key={stat.label} style={{ padding: '18px 20px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)' }}>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: '6px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{stat.label}</p>
                <p style={{ fontFamily: 'var(--font-mono)', fontSize: typeof stat.value === 'number' ? 'var(--text-xl)' : 'var(--text-sm)', fontWeight: 700, color: stat.color, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {stat.value}
                </p>
            </div>
        ))}
    </div>
);

const UpliftBanner = ({ totalUplift }) => (
    <div style={{ padding: '18px 24px', borderRadius: 'var(--radius-lg)', background: 'linear-gradient(135deg, var(--accent-subtle), var(--pop-subtle))', border: '1px solid var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ fontSize: '32px' }}>📦</div>
            <div>
                <p style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '2px' }}>{formatCurrency(totalUplift || 0)} projected monthly uplift from all combos</p>
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>Based on historical co-occurrence patterns. Approve combos to add them to the customer menu.</p>
            </div>
        </div>
        <TrendingUp size={28} color="var(--accent)" style={{ flexShrink: 0 }} />
    </div>
);

const HowItWorksPanel = () => (
    <div style={{ padding: '28px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', marginTop: '8px' }}>
        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-xl)', color: 'var(--text-primary)', marginBottom: '16px' }}>How the Combo Engine Works</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '24px' }}>
            {[
                { step: '01', title: 'Association Mining', desc: 'Scans every order to find items that appear together more often than random chance — using Apriori algorithm.' },
                { step: '02', title: 'Lift Scoring', desc: 'Lift > 1 means the pair is genuinely correlated. Lift of 2× means 2× more likely to be ordered together than separately.' },
                { step: '03', title: '✅ Admin Approve', desc: 'When you click "Approve & Add to Menu", the combo is instantly available for customers to order at the combo price.' },
            ].map(item => (
                <div key={item.step}>
                    <p style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-3xl)', fontWeight: 700, color: 'var(--border-strong)', marginBottom: '8px' }}>{item.step}</p>
                    <p style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>{item.title}</p>
                    <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{item.desc}</p>
                </div>
            ))}
        </div>
    </div>
);

export default function CombosPage({ combos = [], comboSummary = null, loading = false }) {
    const [filter, setFilter] = useState('all');
    const [expandedId, setExpandedId] = useState(null);
    // Map of combo_name → menuItem._id (for approved combos)
    const [approvedMap, setApprovedMap] = useState({}); // { combo_name: menuItemId }

    // Load already-approved combos on mount
    useEffect(() => {
        api.get('/combos/approved').then(res => {
            const map = {};
            for (const item of res.data) {
                map[item.item_name] = item._id;
            }
            setApprovedMap(map);
        }).catch(() => { });
    }, []);

    const handleApprove = useCallback((comboName, menuItemId) => {
        setApprovedMap(prev => ({ ...prev, [comboName]: menuItemId }));
    }, []);

    const handleRevoke = useCallback((comboName) => {
        setApprovedMap(prev => { const n = { ...prev }; delete n[comboName]; return n; });
    }, []);

    const filters = [
        { key: 'all', label: 'All Combos' },
        { key: 'strong', label: '🔥 Strong' },
        { key: 'moderate', label: '✨ Moderate' },
        { key: 'weak', label: '💡 Weak' },
        { key: 'hidden_gem', label: '💎 Has Hidden Gem' },
    ];

    const filteredCombos = combos.filter(combo => {
        if (filter === 'all') return true;
        if (filter === 'hidden_gem') return combo.items.some(i => i.label === 'Hidden Gem');
        return combo.strength === filter;
    });

    if (loading) return (
        <div style={{ padding: '32px' }}>
            {[...Array(3)].map((_, i) => <div key={i} className="skeleton" style={{ height: 320, borderRadius: 'var(--radius-lg)', marginBottom: '20px' }} />)}
        </div>
    );

    if (!combos.length) return (
        <div style={{ textAlign: 'center', padding: '80px 20px' }}>
            <Package size={48} color="var(--text-muted)" style={{ marginBottom: '16px', opacity: 0.3 }} />
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', marginBottom: '0.75rem' }}>No Combo Data Yet</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>Upload your sales data to discover item pairs your customers already love.</p>
        </div>
    );

    return (
        <div className="animate-fade-in">
            <div style={{ marginBottom: '32px' }}>
                <p style={{ color: 'var(--accent)', fontSize: 'var(--text-sm)', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '8px' }}>Association Intelligence</p>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-3xl)', color: 'var(--text-primary)', fontWeight: 700, marginBottom: '12px' }}>Smart Combo Engine</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-base)', maxWidth: '560px', lineHeight: 1.6 }}>
                    Items your customers already order together — approve a combo to add it to the customer menu instantly.
                </p>
            </div>

            <CombosSummaryRow summary={comboSummary} />
            <UpliftBanner totalUplift={comboSummary?.total_projected_uplift} />

            {/* Filter */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '28px', flexWrap: 'wrap' }}>
                {filters.map(f => (
                    <button key={f.key} onClick={() => setFilter(f.key)} style={{
                        padding: '8px 18px', borderRadius: 'var(--radius-xl)', border: '1px solid',
                        borderColor: filter === f.key ? 'var(--accent)' : 'var(--border)',
                        background: filter === f.key ? 'var(--accent-subtle)' : 'var(--bg-surface)',
                        color: filter === f.key ? 'var(--accent-text)' : 'var(--text-secondary)',
                        fontSize: 'var(--text-sm)', fontWeight: filter === f.key ? 600 : 400, cursor: 'pointer',
                    }}>{f.label}</button>
                ))}
                <span style={{ marginLeft: 'auto', color: 'var(--text-muted)', fontSize: 'var(--text-sm)', alignSelf: 'center' }}>
                    {filteredCombos.length} combo{filteredCombos.length !== 1 ? 's' : ''} · {Object.keys(approvedMap).length} on menu
                </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(460px, 1fr))', gap: '20px', marginBottom: '40px' }}>
                {filteredCombos.map((combo, i) => (
                    <ComboCard
                        key={combo.combo_id || i}
                        combo={combo}
                        index={i}
                        isExpanded={expandedId === (combo.combo_id || i)}
                        onToggle={() => setExpandedId(prev => prev === (combo.combo_id || i) ? null : (combo.combo_id || i))}
                        approvedId={approvedMap[combo.combo_name]}
                        onApprove={handleApprove}
                        onRevoke={handleRevoke}
                    />
                ))}
            </div>

            {filteredCombos.length === 0 && (
                <div style={{ textAlign: 'center', padding: '80px 20px', color: 'var(--text-muted)' }}>
                    <Package size={48} style={{ opacity: 0.3, marginBottom: '16px' }} />
                    <p>No combos match this filter.</p>
                </div>
            )}

            <HowItWorksPanel />
        </div>
    );
}
