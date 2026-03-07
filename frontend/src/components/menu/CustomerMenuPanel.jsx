import React, { useState, useEffect } from 'react';
import { Search, Info, Package } from 'lucide-react';

const API = '/api/voice';

export default function CustomerMenuPanel({ onAddItem }) {
    const [menuItems, setMenuItems] = useState([]);
    const [categories, setCategories] = useState([]);
    const [activeCategory, setActiveCategory] = useState('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchMenu = async () => {
            try {
                const res = await fetch(`${API}/menu`);
                const data = await res.json();
                if (data.menu) {
                    setMenuItems(data.menu);

                    // Extract unique categories
                    const cats = ['All', ...new Set(data.menu.map(item => item.category).filter(Boolean))];
                    setCategories(cats);
                }
            } catch (err) {
                console.error("Failed to load menu:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchMenu();
    }, []);

    const filteredItems = menuItems.filter(item => {
        const matchesCat = activeCategory === 'All' || item.category === activeCategory;
        const matchesSearch = item.item_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            item.description?.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCat && matchesSearch;
    });

    if (loading) {
        return (
            <div style={{ padding: '2rem', display: 'flex', justifyContent: 'center', opacity: 0.7 }}>
                <div className="animate-spin">⌛</div>
                <span style={{ marginLeft: '10px' }}>Loading Menu...</span>
            </div>
        );
    }

    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
            overflow: 'hidden',
            boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
        }}>
            {/* Header / Search */}
            <div style={{
                padding: '1.25rem',
                borderBottom: '1px solid var(--border)',
                background: 'rgba(255, 255, 255, 0.02)'
            }}>
                <h2 style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.25rem',
                    marginBottom: '1rem',
                    color: 'var(--text-primary)'
                }}>
                    Our Menu
                </h2>

                <div style={{ position: 'relative' }}>
                    <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                        type="text"
                        placeholder="Search items..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        style={{
                            width: '100%',
                            padding: '0.6rem 1rem 0.6rem 2.2rem',
                            background: 'var(--bg-primary)',
                            border: '1px solid var(--border)',
                            borderRadius: 'var(--radius-md)',
                            color: 'var(--text-primary)',
                            fontSize: 'var(--text-sm)'
                        }}
                    />
                </div>
            </div>

            {/* Categories */}
            <div style={{
                display: 'flex',
                overflowX: 'auto',
                gap: '0.5rem',
                padding: '1rem',
                borderBottom: '1px solid var(--border)',
                scrollbarWidth: 'none', // Firefox
                msOverflowStyle: 'none', // IE/Edge
            }}>
                <style>{`
                    .cat-scroll::-webkit-scrollbar { display: none; }
                `}</style>
                <div className="cat-scroll" style={{ display: 'flex', gap: '0.5rem' }}>
                    {categories.map(cat => (
                        <button
                            key={cat}
                            onClick={() => setActiveCategory(cat)}
                            style={{
                                padding: '0.4rem 1rem',
                                borderRadius: 'var(--radius-full)',
                                fontSize: 'var(--text-xs)',
                                fontWeight: 500,
                                whiteSpace: 'nowrap',
                                transition: 'all 0.2s ease',
                                background: activeCategory === cat ? 'rgba(232, 151, 44, 0.15)' : 'transparent',
                                color: activeCategory === cat ? '#E8972C' : 'var(--text-secondary)',
                                border: `1px solid ${activeCategory === cat ? 'rgba(232, 151, 44, 0.3)' : 'var(--border)'}`,
                                cursor: 'pointer'
                            }}
                        >
                            {cat}
                        </button>
                    ))}
                </div>
            </div>

            {/* Menu Items List */}
            <div style={{
                flex: 1,
                overflowY: 'auto',
                padding: '1rem',
                display: 'grid',
                gridTemplateColumns: '1fr',
                gap: '1rem',
                alignContent: 'start'
            }}>
                {filteredItems.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)', fontSize: '14px' }}>
                        No items found matching your search.
                    </div>
                ) : (
                    filteredItems.map(item => (
                        <div key={item.sku_id} style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            padding: '1rem',
                            background: item.isCombo ? 'rgba(232,151,44,0.04)' : 'var(--bg-primary)',
                            border: item.isCombo ? '1px solid rgba(232,151,44,0.25)' : '1px solid var(--border)',
                            borderRadius: 'var(--radius-md)',
                            gap: '1rem',
                            transition: 'border-color 0.2s',
                        }} className="menu-item-card">
                            <style>{`
                                .menu-item-card:hover { border-color: rgba(232, 151, 44, 0.4); }
                            `}</style>

                            <div style={{ flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                                    <h3 style={{ fontSize: 'var(--text-sm)', fontWeight: 600, margin: 0 }}>
                                        {item.item_name}
                                    </h3>
                                    {item.isCombo && (
                                        <span style={{
                                            fontSize: '10px',
                                            background: 'rgba(232,151,44,0.15)',
                                            color: '#E8972C',
                                            padding: '2px 7px',
                                            borderRadius: '4px',
                                            fontWeight: 700,
                                            border: '1px solid rgba(232,151,44,0.3)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '3px'
                                        }}>
                                            <Package size={9} /> Combo Deal
                                        </span>
                                    )}
                                    {item.is_bestseller && !item.isCombo && (
                                        <span style={{
                                            fontSize: '10px',
                                            background: 'rgba(239, 68, 68, 0.1)',
                                            color: '#ef4444',
                                            padding: '2px 6px',
                                            borderRadius: '4px',
                                            fontWeight: 600
                                        }}>
                                            Bestseller
                                        </span>
                                    )}
                                </div>

                                {item.isCombo && item.combo_items && item.combo_items.length > 0 && (
                                    <p style={{
                                        fontSize: '11px',
                                        color: 'var(--text-muted)',
                                        margin: '0 0 6px 0',
                                        lineHeight: 1.4,
                                    }}>
                                        Includes: {item.combo_items.join(' + ')}
                                    </p>
                                )}

                                {!item.isCombo && item.description && (
                                    <p style={{
                                        fontSize: '12px',
                                        color: 'var(--text-muted)',
                                        margin: '0 0 8px 0',
                                        lineHeight: 1.4,
                                        display: '-webkit-box',
                                        WebkitLineClamp: 2,
                                        WebkitBoxOrient: 'vertical',
                                        overflow: 'hidden'
                                    }}>
                                        {item.description}
                                    </p>
                                )}

                                <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: item.isCombo ? '#E8972C' : 'var(--text-primary)' }}>
                                    ₹{item.price}
                                </div>
                            </div>

                            <button
                                onClick={() => onAddItem(item)}
                                style={{
                                    background: 'linear-gradient(135deg, rgba(232,151,44,0.2), rgba(255,184,77,0.15))',
                                    border: '1px solid rgba(232,151,44,0.4)',
                                    color: '#FFB84D',
                                    padding: '0.45rem 1rem',
                                    borderRadius: 'var(--radius-sm)',
                                    fontSize: 'var(--text-xs)',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    transition: 'all 0.2s',
                                    flexShrink: 0,
                                    whiteSpace: 'nowrap',
                                }}
                                onMouseOver={(e) => {
                                    e.currentTarget.style.background = 'rgba(232, 151, 44, 0.3)';
                                    e.currentTarget.style.borderColor = '#E8972C';
                                    e.currentTarget.style.color = '#fff';
                                }}
                                onMouseOut={(e) => {
                                    e.currentTarget.style.background = 'linear-gradient(135deg, rgba(232,151,44,0.2), rgba(255,184,77,0.15))';
                                    e.currentTarget.style.borderColor = 'rgba(232,151,44,0.4)';
                                    e.currentTarget.style.color = '#FFB84D';
                                }}
                            >
                                + Add
                            </button>
                        </div>
                    ))
                )}
            </div>

            <div style={{
                padding: '0.75rem',
                borderTop: '1px solid var(--border)',
                background: 'rgba(255, 255, 255, 0.02)',
                fontSize: '11px',
                color: 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                justifyContent: 'center'
            }}>
                <Info size={12} />
                Click <strong style={{ color: '#FFB84D' }}>+ Add</strong> to add items to your cart →
            </div>
        </div>
    );
}
