import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { formatCurrency } from '../../utils/formatters.js';
import { Trophy } from 'lucide-react';

const CAT_COLORS = ['#E8972C', '#2DD4BF', '#FBBF24', '#F87171', '#818CF8', '#34D399', '#64748B', '#FB923C'];

export default function TopPerformers({ items = [] }) {
    if (!items.length) return null;

    const sorted = [...items].sort((a, b) =>
        (b.contribution_margin * (b.popularity_score || 1)) - (a.contribution_margin * (a.popularity_score || 1))
    ).slice(0, 5);

    const categories = {};
    items.forEach(item => {
        if (item.category) {
            categories[item.category] = (categories[item.category] || 0) + 1;
        }
    });
    const catData = Object.entries(categories).map(([name, value]) => ({ name, value }));

    return (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            {/* Top Performers */}
            <div className="card" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                    <Trophy size={18} color="var(--accent)" />
                    <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)' }}>Top Performers</h3>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {sorted.map((item, i) => (
                        <div key={i} style={{
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            padding: '0.6rem 0.75rem', borderRadius: 'var(--radius-md)',
                            background: i === 0 ? 'var(--accent-subtle)' : 'var(--bg-elevated)',
                            border: i === 0 ? '1px solid var(--accent)' : '1px solid transparent'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <span style={{
                                    fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 'var(--text-sm)',
                                    color: i === 0 ? 'var(--accent-text)' : 'var(--text-muted)', width: 24
                                }}>
                                    #{i + 1}
                                </span>
                                <div>
                                    <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>{item.item_name}</div>
                                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{item.category}</div>
                                </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-sm)', color: 'var(--success)', fontWeight: 600 }}>
                                    {formatCurrency(item.contribution_margin)}
                                </div>
                                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>margin</div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Category Distribution */}
            <div className="card" style={{ padding: '1.5rem' }}>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)', marginBottom: '1rem' }}>Category Mix</h3>
                <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                        <Pie data={catData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80}>
                            {catData.map((_, i) => <Cell key={i} fill={CAT_COLORS[i % CAT_COLORS.length]} />)}
                        </Pie>
                        <Tooltip
                            contentStyle={{
                                background: 'var(--bg-surface)', border: '1px solid var(--border)',
                                borderRadius: 'var(--radius-md)', fontSize: 'var(--text-xs)'
                            }}
                        />
                    </PieChart>
                </ResponsiveContainer>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.5rem', justifyContent: 'center' }}>
                    {catData.map((cat, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <div style={{ width: 8, height: 8, borderRadius: '50%', background: CAT_COLORS[i % CAT_COLORS.length] }} />
                            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>{cat.name} ({cat.value})</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
