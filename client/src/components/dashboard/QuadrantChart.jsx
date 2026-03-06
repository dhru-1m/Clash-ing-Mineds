import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceArea } from 'recharts';

const LABEL_COLORS = {
    'Star': '#E8972C',
    'Hidden Gem': '#2DD4BF',
    'Risk Item': '#FBBF24',
    'Dead Weight': '#64748B',
};

const CustomDot = ({ cx, cy, payload }) => {
    const color = LABEL_COLORS[payload.label] || '#64748B';
    return (
        <g>
            <circle cx={cx} cy={cy} r={8} fill={color} fillOpacity={0.2} stroke={color} strokeWidth={1.5} />
            <circle cx={cx} cy={cy} r={4} fill={color} />
        </g>
    );
};

const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0]?.payload;
    return (
        <div style={{
            background: 'var(--bg-surface)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)', padding: '12px 16px',
            boxShadow: 'var(--shadow-md)', maxWidth: 220
        }}>
            <p style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px', fontSize: 'var(--text-sm)' }}>{d.item_name}</p>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: '4px' }}>Category: {d.category}</p>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Margin: {d.margin_pct?.toFixed(1)}%</p>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Popularity: {(d.popularity_score * 100).toFixed(0)}%</p>
            <span style={{
                display: 'inline-block', marginTop: '6px', padding: '2px 8px',
                borderRadius: 'var(--radius-xl)', fontSize: '10px', fontWeight: 700,
                background: LABEL_COLORS[d.label] + '1A', color: LABEL_COLORS[d.label]
            }}>
                {d.label}
            </span>
        </div>
    );
};

export default function QuadrantChart({ items = [] }) {
    if (!items.length) return null;

    return (
        <div className="card" style={{ padding: '1.5rem' }}>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)', marginBottom: '1rem' }}>
                Menu Quadrant Map
            </h3>
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                {Object.entries(LABEL_COLORS).map(([label, color]) => (
                    <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <div style={{ width: 10, height: 10, borderRadius: '50%', background: color }} />
                        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>{label}</span>
                    </div>
                ))}
            </div>
            <ResponsiveContainer width="100%" height={360}>
                <ScatterChart margin={{ top: 10, right: 10, bottom: 30, left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis type="number" dataKey="popularity_score" name="Popularity" domain={[0, 1]}
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        label={{ value: 'Popularity →', position: 'bottom', fill: 'var(--text-muted)', fontSize: 12, offset: 10 }} />
                    <YAxis type="number" dataKey="margin_pct" name="Margin %"
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        label={{ value: 'Margin % →', angle: -90, position: 'left', fill: 'var(--text-muted)', fontSize: 12 }} />
                    <ReferenceArea x1={0.5} x2={1} y1={items.reduce((s, i) => s + (i.margin_pct || 0), 0) / items.length} y2={100}
                        fill="#E8972C" fillOpacity={0.03} label="" />
                    <Tooltip content={<CustomTooltip />} />
                    <Scatter name="Items" data={items} shape={<CustomDot />} />
                </ScatterChart>
            </ResponsiveContainer>
        </div>
    );
}
