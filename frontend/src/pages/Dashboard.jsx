import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../hooks/useTheme.js';
import api from '../services/api.js';
import CSVUploader from '../components/upload/CSVUploader.jsx';
import RevenueUpliftCard from '../components/dashboard/RevenueUpliftCard.jsx';
import QuadrantChart from '../components/dashboard/QuadrantChart.jsx';
import TopPerformers from '../components/dashboard/TopPerformers.jsx';
import MarginTable from '../components/dashboard/MarginTable.jsx';
import CombosPage from '../components/dashboard/ComboSuggestions.jsx';
import LiveOrderStats from '../components/dashboard/LiveOrderStats.jsx';
import PriceRecommendations from '../components/dashboard/PriceRecommendations.jsx';

import LiveOrders from './LiveOrders.jsx';
import { useOrders } from '../context/OrderContext.jsx';
import { formatDate } from '../utils/formatters.js';
import {
    LayoutDashboard, BarChart3, Zap, DollarSign, FileText,
    Upload, LogOut, Sparkles, Gem, ChevronLeft, ChevronRight,
    Download, Trash2, Moon, Sun, ClipboardList
} from 'lucide-react';

const TABS = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'live-orders', label: 'Live Orders', icon: ClipboardList, badge: true },
    { id: 'analysis', label: 'Menu Analysis', icon: BarChart3 },
    { id: 'combos', label: 'Combos', icon: Zap },
    { id: 'pricing', label: 'Pricing', icon: DollarSign },
    { id: 'reports', label: 'Reports', icon: FileText },
];

export default function Dashboard({ initialTab }) {
    const { user, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const { orders } = useOrders();
    const navigate = useNavigate();
    const [tab, setTab] = useState(initialTab || 'overview');
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [showUpload, setShowUpload] = useState(false);

    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [reports, setReports] = useState([]);

    const fetchLatest = async () => {
        setLoading(true);
        try {
            const res = await api.get('/analysis/latest');
            setReport(res.data);
        } catch (err) {
            if (err.response?.status === 404) setReport(null);
        } finally {
            setLoading(false);
        }
    };

    const fetchHistory = async () => {
        try {
            const res = await api.get('/analysis/history');
            setReports(res.data);
        } catch (e) { /* ignore */ }
    };

    useEffect(() => { fetchLatest(); fetchHistory(); }, []);

    const handleLogout = async () => { await logout(); navigate('/login'); };

    const handleUploadComplete = () => {
        setShowUpload(false);
        fetchLatest();
        fetchHistory();
    };

    const handleDeleteReport = async (id) => {
        try { await api.delete(`/analysis/${id}`); fetchHistory(); fetchLatest(); } catch (e) { /* ignore */ }
    };

    const hiddenGems = report?.classification?.hidden_gems || [];
    const hiddenGemUplift = report?.price_optimizations
        ?.filter(p => hiddenGems.some(h => h.item_name === p.item_name))
        ?.reduce((sum, p) => sum + (p.estimated_monthly_uplift || 0), 0) || 0;

    const renderContent = () => {
        if (loading) {
            return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 120, borderRadius: 'var(--radius-lg)' }} />)}
                </div>
            );
        }

        // Functional tabs that don't depend on analysis report
        if (tab === 'live-orders') return <LiveOrders />;
        if (tab === 'voice-order') return (
            <div className="max-w-4xl mx-auto h-[600px]">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold text-[var(--color-textPrimary)]">🎙 Voice Ordering Terminal</h2>
                    <span className="bg-emerald-500/10 text-emerald-500 px-3 py-1 rounded-full text-sm font-medium border border-emerald-500/20">
                        Live
                    </span>
                </div>
                <div className="h-full border border-[var(--color-border)] rounded-xl overflow-hidden shadow-lg bg-[var(--color-card)]">
                    <VoiceOrderPanel />
                </div>
            </div>
        );

        if (tab === 'overview' && !report) {
            return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }} className="animate-fade-in">
                    <LiveOrderStats />
                    <div style={{ textAlign: 'center', padding: '3rem 2rem', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-lg)', border: '1px dashed var(--border)' }}>
                        <Upload size={40} color="var(--text-muted)" style={{ marginBottom: '1rem' }} />
                        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-xl)', marginBottom: '0.75rem' }}>
                            No Menu Analysis Yet
                        </h2>
                        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', maxWidth: 400, margin: '0 auto 1.5rem', fontSize: 'var(--text-sm)' }}>
                            Upload your menu and sales CSV files to run the intelligence engine and see insights.
                        </p>
                        <button className="btn btn-primary btn-lg" onClick={() => setShowUpload(true)}>
                            <Upload size={18} /> Upload CSV Data
                        </button>
                    </div>
                </div>
            );
        }

        // Combos and Pricing show their own empty states — handle before null guard
        if (tab === 'combos' && !report) {
            return (
                <CombosPage combos={[]} comboSummary={null} loading={false} />
            );
        }
        if (tab === 'pricing' && !report) {
            return (
                <div className="animate-fade-in" style={{ textAlign: 'center', padding: '5rem 2rem' }}>
                    <span style={{ fontSize: '3rem' }}>📊</span>
                    <h2 style={{ fontFamily: 'var(--font-display)', marginTop: '1rem', marginBottom: '0.5rem' }}>No Pricing Data Yet</h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginBottom: '1.5rem' }}>Upload your menu and sales CSV to generate price recommendations.</p>
                    <button className="btn btn-primary" onClick={() => setShowUpload(true)}><Upload size={16} /> Upload CSV</button>
                </div>
            );
        }

        if (!report) {
            return null;
        }

        switch (tab) {
            case 'overview':
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }} className="animate-fade-in">
                        <LiveOrderStats />
                        <RevenueUpliftCard summary={report.summary} />
                        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '1rem' }}>
                            <QuadrantChart items={report.all_items} />
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                {hiddenGems.length > 0 && (
                                    <div className="card" style={{ padding: '1.25rem', borderLeft: '3px solid var(--label-gem)', background: 'var(--pop-subtle)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                            <Gem size={18} color="var(--label-gem)" />
                                            <span style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>
                                                {hiddenGems.length} Hidden Gem{hiddenGems.length > 1 ? 's' : ''} Found
                                            </span>
                                        </div>
                                        <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                                            You're leaving ~₹{Math.round(hiddenGemUplift).toLocaleString('en-IN')}/mo on the table.
                                            These high-margin items need more promotion.
                                        </p>
                                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                                            <button className="btn btn-sm btn-secondary" onClick={() => setTab('analysis')}>View Hidden Gems</button>
                                            <button className="btn btn-sm btn-ghost" onClick={() => setTab('combos')}>Create Combos</button>
                                        </div>
                                    </div>
                                )}
                                <div className="card" style={{ padding: '1.25rem' }}>
                                    <h4 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-base)', marginBottom: '0.75rem' }}>
                                        Classification Summary
                                    </h4>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                                        {[
                                            { label: 'Stars', count: report.classification?.stars?.length || 0, icon: '⭐', color: 'var(--label-star)' },
                                            { label: 'Hidden Gems', count: report.classification?.hidden_gems?.length || 0, icon: '💎', color: 'var(--label-gem)' },
                                            { label: 'Risk Items', count: report.classification?.risk_items?.length || 0, icon: '⚠️', color: 'var(--label-risk)' },
                                            { label: 'Dead Weight', count: report.classification?.dead_weights?.length || 0, icon: '❌', color: 'var(--label-dead)' },
                                        ].map((s, i) => (
                                            <div key={i} style={{
                                                padding: '0.6rem', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)',
                                                display: 'flex', alignItems: 'center', gap: '0.5rem'
                                            }}>
                                                <span style={{ fontSize: '1.1rem' }}>{s.icon}</span>
                                                <div>
                                                    <div style={{ fontSize: '1.1rem', fontWeight: 700, color: s.color, fontFamily: 'var(--font-mono)' }}>{s.count}</div>
                                                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{s.label}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <TopPerformers items={report.all_items} />
                    </div>
                );

            case 'analysis':
                return <div className="animate-fade-in"><MarginTable items={report.all_items} /></div>;

            case 'combos':
                return (
                    <CombosPage
                        combos={report.combos || []}
                        comboSummary={report.combo_summary}
                        loading={false}
                    />
                );

            case 'pricing':
                return <div className="animate-fade-in"><PriceRecommendations pricing={report.price_optimizations} /></div>;

            case 'reports':
                return (
                    <div className="animate-fade-in">
                        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)', marginBottom: '1rem' }}>
                            Analysis History
                        </h3>
                        {reports.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)' }}>No reports yet.</p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                {reports.map((r, i) => (
                                    <div key={i} className="card" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                                                Analysis — {formatDate(r.generatedAt)}
                                            </div>
                                            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                                                {r.summary?.total_items_analyzed} items · Margin: {r.summary?.avg_margin_pct?.toFixed(1)}%
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                                            <button className="btn btn-sm btn-ghost" title="Download JSON" onClick={() => {
                                                const blob = new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' });
                                                const url = URL.createObjectURL(blob);
                                                const a = document.createElement('a'); a.href = url; a.download = `report-${r._id}.json`; a.click();
                                                URL.revokeObjectURL(url);
                                            }}>
                                                <Download size={14} />
                                            </button>
                                            <button className="btn btn-sm btn-ghost" title="Delete" onClick={() => handleDeleteReport(r._id)} style={{ color: 'var(--danger)' }}>
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                );

            default: return null;
        }
    };

    return (
        <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
            {/* Sidebar — always dark */}
            <aside style={{
                width: sidebarOpen ? 240 : 60,
                background: 'var(--bg-sidebar)', borderRight: '1px solid var(--border)',
                padding: '1.25rem 0', display: 'flex', flexDirection: 'column',
                transition: 'width 0.3s ease', flexShrink: 0, overflow: 'hidden',
            }}>
                {/* Logo */}
                <div style={{ padding: '0 1rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
                        <Sparkles size={20} color="#E8972C" style={{ flexShrink: 0 }} />
                        {sidebarOpen && (
                            <span style={{ fontFamily: 'var(--font-display)', fontSize: '1rem', fontWeight: 700, color: '#FFB84D', whiteSpace: 'nowrap' }}>
                                PetpoojaPulse
                            </span>
                        )}
                    </div>
                    <button onClick={() => setSidebarOpen(!sidebarOpen)} style={{
                        background: 'none', border: 'none', cursor: 'pointer', color: '#9AA5BE', padding: 4
                    }}>
                        {sidebarOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
                    </button>
                </div>

                {/* Restaurant info */}
                {sidebarOpen && user && (
                    <div style={{ padding: '0 1rem', marginBottom: '1.5rem' }}>
                        <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: '#EEF0F6' }}>
                            {user.restaurantName || "My Restaurant"}
                        </div>
                        <div style={{ fontSize: 'var(--text-xs)', color: '#9AA5BE' }}>{user.name}</div>
                    </div>
                )}

                {/* Nav */}
                <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.25rem', padding: '0 0.5rem' }}>
                    {TABS.map(t => (
                        <button key={t.id} onClick={() => setTab(t.id)} style={{
                            display: 'flex', alignItems: 'center', gap: '0.75rem',
                            padding: sidebarOpen ? '0.6rem 0.75rem' : '0.6rem',
                            borderRadius: 'var(--radius-md)', border: 'none',
                            background: tab === t.id ? 'rgba(232,151,44,0.15)' : 'transparent',
                            color: tab === t.id ? '#FFB84D' : '#9AA5BE',
                            cursor: 'pointer', fontSize: 'var(--text-sm)', fontWeight: tab === t.id ? 600 : 400,
                            transition: 'all 0.2s ease', width: '100%',
                            justifyContent: sidebarOpen ? 'flex-start' : 'center',
                            position: 'relative'
                        }}>
                            <t.icon size={18} style={{ flexShrink: 0 }} />
                            {sidebarOpen && <span>{t.label}</span>}
                            {t.badge && orders.length > 0 && (
                                <span style={{
                                    position: sidebarOpen ? 'static' : 'absolute',
                                    marginLeft: sidebarOpen ? 'auto' : '0',
                                    top: sidebarOpen ? 'auto' : '4px',
                                    right: sidebarOpen ? 'auto' : '4px',
                                    background: '#f97316',
                                    color: 'white',
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    padding: '1px 6px',
                                    borderRadius: '10px',
                                    minWidth: '18px',
                                    textAlign: 'center'
                                }}>
                                    {orders.length}
                                </span>
                            )}
                        </button>
                    ))}

                    <button onClick={() => setShowUpload(!showUpload)} style={{
                        display: 'flex', alignItems: 'center', gap: '0.75rem',
                        padding: sidebarOpen ? '0.6rem 0.75rem' : '0.6rem',
                        borderRadius: 'var(--radius-md)', border: '1px dashed #3A4A68',
                        background: showUpload ? 'rgba(232,151,44,0.15)' : 'transparent',
                        color: showUpload ? '#FFB84D' : '#9AA5BE',
                        cursor: 'pointer', fontSize: 'var(--text-sm)', width: '100%',
                        marginTop: '0.5rem', justifyContent: sidebarOpen ? 'flex-start' : 'center'
                    }}>
                        <Upload size={18} style={{ flexShrink: 0 }} />
                        {sidebarOpen && <span>Upload CSV</span>}
                    </button>
                </nav>

                {/* Bottom: Theme toggle + Logout */}
                <div style={{ padding: '0 0.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <button onClick={toggleTheme} style={{
                        display: 'flex', alignItems: 'center', gap: '0.75rem',
                        padding: sidebarOpen ? '0.6rem 0.75rem' : '0.6rem',
                        borderRadius: 'var(--radius-md)', border: '1px solid #2A3449',
                        background: '#232B3E', color: '#9AA5BE',
                        cursor: 'pointer', fontSize: 'var(--text-sm)', width: '100%',
                        justifyContent: sidebarOpen ? 'flex-start' : 'center'
                    }}>
                        {theme === 'dark'
                            ? <Sun size={16} color="#FBBF24" style={{ flexShrink: 0 }} />
                            : <Moon size={16} color="#2DD4BF" style={{ flexShrink: 0 }} />
                        }
                        {sidebarOpen && <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>}
                    </button>

                    <button onClick={handleLogout} style={{
                        display: 'flex', alignItems: 'center', gap: '0.75rem',
                        padding: sidebarOpen ? '0.6rem 0.75rem' : '0.6rem',
                        borderRadius: 'var(--radius-md)', border: 'none',
                        background: 'transparent', color: '#5A6480',
                        cursor: 'pointer', fontSize: 'var(--text-sm)', width: '100%',
                        justifyContent: sidebarOpen ? 'flex-start' : 'center'
                    }}>
                        <LogOut size={18} style={{ flexShrink: 0 }} />
                        {sidebarOpen && <span>Logout</span>}
                    </button>
                </div>
            </aside>

            {/* Main content */}
            <main style={{ flex: 1, padding: '1.5rem 2rem', overflow: 'auto', minWidth: 0, background: 'var(--bg-canvas)' }}>
                <div style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', marginBottom: '0.25rem' }}>
                            {TABS.find(t => t.id === tab)?.label || 'Dashboard'}
                        </h1>
                        {report?.dateRange && (
                            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                                Data range: {formatDate(report.dateRange.start)} — {formatDate(report.dateRange.end)}
                            </p>
                        )}
                    </div>
                    {report && (
                        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                            Last analysis: {formatDate(report.generatedAt)}
                        </div>
                    )}
                </div>

                {showUpload && (
                    <div style={{ marginBottom: '1.5rem' }} className="animate-fade-in">
                        <CSVUploader onUploadComplete={handleUploadComplete} />
                    </div>
                )}

                {renderContent()}
            </main>
        </div>
    );
}
