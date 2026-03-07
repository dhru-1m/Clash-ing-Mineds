import { useState, useMemo } from 'react';
import { formatCurrency, formatPercent, getLabelColor, getLabelBadgeClass } from '../../utils/formatters.js';
import { ArrowUpDown, ChevronDown, ChevronUp, Search } from 'lucide-react';

const FILTERS = ['All', 'Star', 'Hidden Gem', 'Risk Item', 'Dead Weight'];

export default function MarginTable({ items = [] }) {
    const [sortKey, setSortKey] = useState('contribution_margin');
    const [sortDir, setSortDir] = useState('desc');
    const [filter, setFilter] = useState('All');
    const [expandedIdx, setExpandedIdx] = useState(null);
    const [search, setSearch] = useState('');

    const handleSort = (key) => {
        if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
        else { setSortKey(key); setSortDir('desc'); }
    };

    const filtered = useMemo(() => {
        let data = [...items];
        if (filter !== 'All') data = data.filter(i => i.label === filter);
        if (search) data = data.filter(i => i.item_name.toLowerCase().includes(search.toLowerCase()));
        data.sort((a, b) => sortDir === 'asc' ? (a[sortKey] || 0) - (b[sortKey] || 0) : (b[sortKey] || 0) - (a[sortKey] || 0));
        return data;
    }, [items, filter, search, sortKey, sortDir]);

    const SortIcon = ({ col }) => (
        <span style={{ marginLeft: '4px', display: 'inline-flex' }}>
            {sortKey === col
                ? (sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />)
                : <ArrowUpDown size={10} style={{ opacity: 0.3 }} />}
        </span>
    );

    return (
        <div>
            {/* Control bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', gap: '1rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {FILTERS.map(f => (
                        <button key={f} onClick={() => setFilter(f)} style={{
                            padding: '6px 14px', borderRadius: 'var(--radius-xl)',
                            border: '1px solid', borderColor: filter === f ? 'var(--accent)' : 'var(--border)',
                            background: filter === f ? 'var(--accent-subtle)' : 'var(--bg-surface)',
                            color: filter === f ? 'var(--accent-text)' : 'var(--text-secondary)',
                            fontSize: 'var(--text-xs)', fontWeight: filter === f ? 600 : 400,
                            cursor: 'pointer', fontFamily: 'var(--font-body)'
                        }}>
                            {f}
                        </button>
                    ))}
                </div>
                <div style={{ position: 'relative' }}>
                    <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                        className="input" placeholder="Search items..."
                        value={search} onChange={e => setSearch(e.target.value)}
                        style={{ paddingLeft: '32px', width: 200, fontSize: 'var(--text-xs)' }}
                    />
                </div>
            </div>

            {/* Table */}
            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th onClick={() => handleSort('item_name')}>Item <SortIcon col="item_name" /></th>
                            <th>Category</th>
                            <th onClick={() => handleSort('selling_price')}>Price <SortIcon col="selling_price" /></th>
                            <th onClick={() => handleSort('food_cost')}>Cost <SortIcon col="food_cost" /></th>
                            <th onClick={() => handleSort('contribution_margin')}>Margin <SortIcon col="contribution_margin" /></th>
                            <th onClick={() => handleSort('margin_pct')}>Margin % <SortIcon col="margin_pct" /></th>
                            <th onClick={() => handleSort('popularity_score')}>Popularity <SortIcon col="popularity_score" /></th>
                            <th>Label</th>
                            <th style={{ width: 40 }}></th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map((item, i) => (
                            <>
                                <tr key={i} style={{ cursor: 'pointer' }} onClick={() => setExpandedIdx(expandedIdx === i ? null : i)}>
                                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.item_name}</td>
                                    <td>{item.category}</td>
                                    <td style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(item.selling_price)}</td>
                                    <td style={{ fontFamily: 'var(--font-mono)' }}>{formatCurrency(item.food_cost)}</td>
                                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--success)', fontWeight: 600 }}>
                                        {formatCurrency(item.contribution_margin)}
                                    </td>
                                    <td style={{ fontFamily: 'var(--font-mono)' }}>{formatPercent(item.margin_pct)}</td>
                                    <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--border)', overflow: 'hidden' }}>
                                                <div style={{ height: '100%', width: `${(item.popularity_score || 0) * 100}%`, background: 'var(--accent)', borderRadius: 2 }} />
                                            </div>
                                            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)' }}>
                                                {((item.popularity_score || 0) * 100).toFixed(0)}%
                                            </span>
                                        </div>
                                    </td>
                                    <td><span className={`badge ${getLabelBadgeClass(item.label)}`}>{item.label}</span></td>
                                    <td style={{ color: 'var(--text-muted)' }}>
                                        {expandedIdx === i ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                    </td>
                                </tr>
                                {expandedIdx === i && (
                                    <tr key={`expanded-${i}`}>
                                        <td colSpan={9} style={{ padding: '1rem', background: 'var(--bg-elevated)' }}>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
                                                <div style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-surface)' }}>
                                                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: '4px' }}>Classification</div>
                                                    <div style={{ fontWeight: 700, color: getLabelColor(item.label) }}>{item.label}</div>
                                                </div>
                                                <div style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-surface)' }}>
                                                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: '4px' }}>Revenue per Unit</div>
                                                    <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{formatCurrency(item.selling_price)}</div>
                                                </div>
                                                <div style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-surface)' }}>
                                                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: '4px' }}>Profit per Unit</div>
                                                    <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--success)' }}>{formatCurrency(item.contribution_margin)}</div>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </>
                        ))}
                    </tbody>
                </table>
            </div>

            <div style={{ marginTop: '0.75rem', fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                Showing {filtered.length} of {items.length} items
            </div>
        </div>
    );
}
