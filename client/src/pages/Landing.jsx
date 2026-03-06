import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { TrendingUp, Zap, BarChart3, ChevronRight, Sparkles, Target, DollarSign } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import ThemeToggle from '../components/ThemeToggle.jsx';

const AnimCounter = ({ end, prefix = '', suffix = '', duration = 2000 }) => {
    const [val, setVal] = useState(0);
    const ref = useRef(null);
    useEffect(() => {
        const observer = new IntersectionObserver(([e]) => {
            if (e.isIntersecting) {
                let start = 0;
                const step = end / (duration / 16);
                const timer = setInterval(() => {
                    start += step;
                    if (start >= end) { start = end; clearInterval(timer); }
                    setVal(Math.floor(start));
                }, 16);
                observer.disconnect();
            }
        });
        if (ref.current) observer.observe(ref.current);
        return () => observer.disconnect();
    }, [end, duration]);
    return <span ref={ref}>{prefix}{val.toLocaleString('en-IN')}{suffix}</span>;
};

const Particles = () => {
    const particles = Array.from({ length: 18 }, (_, i) => ({
        id: i,
        size: Math.random() * 300 + 50,
        left: Math.random() * 100,
        top: Math.random() * 100,
        delay: Math.random() * 4,
        duration: Math.random() * 4 + 4,
    }));
    return (
        <div className="particles-bg">
            {particles.map(p => (
                <div key={p.id} className="particle" style={{
                    width: p.size, height: p.size,
                    left: `${p.left}%`, top: `${p.top}%`,
                    animationDelay: `${p.delay}s`,
                    animationDuration: `${p.duration}s`
                }} />
            ))}
        </div>
    );
};

const features = [
    { icon: Target, title: 'Menu Intelligence', desc: 'Classify every item with the Boston Matrix — Stars, Hidden Gems, Risk Items, Dead Weight.' },
    { icon: Zap, title: 'Combo Engine', desc: 'Discover which items are bought together using Apriori association mining.' },
    { icon: DollarSign, title: 'Price Optimizer', desc: '3-technique pricing: Rule-based, Market Benchmark, and Dynamic Windows.' },
];

const steps = [
    { num: '01', title: 'Upload CSV', desc: 'Drop your menu and sales CSVs from any PoS system.' },
    { num: '02', title: 'AI Analysis', desc: '6-stage pipeline: Margins → Popularity → Classification → Combos → Pricing → Report.' },
    { num: '03', title: 'Act on Insights', desc: 'Get actionable recommendations to increase revenue and cut waste.' },
];

export default function Landing() {
    const { user } = useAuth();

    return (
        <div style={{ minHeight: '100vh', position: 'relative' }}>
            <Particles />

            {/* Navbar */}
            <nav className="glass" style={{
                position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50,
                padding: '1rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between'
            }}>
                <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Sparkles size={24} color="var(--accent)" />
                    <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 700, color: 'var(--accent-text)' }}>
                        PetpoojaPulse
                    </span>
                </Link>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    <ThemeToggle collapsed />
                    {user ? (
                        <Link to="/dashboard" className="btn btn-primary">Dashboard</Link>
                    ) : (
                        <>
                            <Link to="/login" className="btn btn-ghost">Log In</Link>
                            <Link to="/signup" className="btn btn-primary">Get Started</Link>
                        </>
                    )}
                </div>
            </nav>

            {/* Hero */}
            <section style={{
                minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center',
                justifyContent: 'center', textAlign: 'center', padding: '6rem 2rem 4rem', position: 'relative', zIndex: 1
            }}>
                <div className="animate-fade-in-up" style={{ maxWidth: 800 }}>
                    <div style={{
                        display: 'inline-block', padding: '0.4rem 1rem', borderRadius: 'var(--radius-xl)',
                        background: 'var(--accent-subtle)', color: 'var(--accent-text)',
                        fontSize: 'var(--text-sm)', fontWeight: 600, marginBottom: '1.5rem'
                    }}>
                        🍽️ Built for Indian Restaurants
                    </div>
                    <h1 style={{ fontSize: 'clamp(2.5rem, 5vw, 4rem)', marginBottom: '1.5rem', lineHeight: 1.1, fontFamily: 'var(--font-display)' }}>
                        Your PoS Data Has Secrets.{' '}
                        <span style={{ color: 'var(--accent-text)' }}>We Find Them.</span>
                    </h1>
                    <p style={{ fontSize: 'var(--text-lg)', color: 'var(--text-secondary)', maxWidth: 600, margin: '0 auto 2.5rem', lineHeight: 1.7 }}>
                        Revenue Intelligence for Indian Restaurants — Upload your sales data,
                        discover hidden profits in minutes.
                    </p>
                    <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                        <Link to="/signup" className="btn btn-primary btn-lg">
                            Get Started Free <ChevronRight size={18} />
                        </Link>
                        <a href="#features" className="btn btn-secondary btn-lg">
                            See How It Works
                        </a>
                    </div>
                </div>

                {/* Stat counters */}
                <div className="animate-fade-in-up" style={{
                    display: 'flex', gap: '3rem', marginTop: '4rem', flexWrap: 'wrap', justifyContent: 'center'
                }}>
                    {[
                        { value: 28000, prefix: '₹', suffix: '', label: 'avg. monthly uplift' },
                        { value: 3, prefix: '', suffix: ' min', label: 'to insights' },
                        { value: 6, prefix: '', suffix: '', label: 'analysis engines' },
                    ].map((s, i) => (
                        <div key={i} style={{ textAlign: 'center' }}>
                            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-3xl)', fontWeight: 700, color: 'var(--accent-text)' }}>
                                <AnimCounter end={s.value} prefix={s.prefix} suffix={s.suffix} />
                            </div>
                            <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>{s.label}</div>
                        </div>
                    ))}
                </div>
            </section>

            {/* Features */}
            <section id="features" style={{ padding: '6rem 2rem', position: 'relative', zIndex: 1 }}>
                <div style={{ maxWidth: 1100, margin: '0 auto' }}>
                    <h2 style={{ textAlign: 'center', fontSize: 'var(--text-3xl)', marginBottom: '0.75rem', fontFamily: 'var(--font-display)' }}>
                        Intelligence <span style={{ color: 'var(--accent-text)' }}>Suite</span>
                    </h2>
                    <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginBottom: '3rem', fontSize: 'var(--text-base)' }}>
                        Three powerful engines working together.
                    </p>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }} className="stagger-children">
                        {features.map((f, i) => (
                            <div key={i} className="card" style={{ textAlign: 'center', padding: '2rem' }}>
                                <div style={{
                                    width: 56, height: 56, borderRadius: '50%',
                                    background: 'var(--accent-subtle)', display: 'flex', alignItems: 'center',
                                    justifyContent: 'center', margin: '0 auto 1.25rem'
                                }}>
                                    <f.icon size={24} color="var(--accent)" />
                                </div>
                                <h3 style={{ fontSize: 'var(--text-xl)', marginBottom: '0.75rem', fontFamily: 'var(--font-display)' }}>{f.title}</h3>
                                <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', lineHeight: 1.7 }}>{f.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* How It Works */}
            <section style={{ padding: '6rem 2rem', background: 'var(--bg-surface)', position: 'relative', zIndex: 1 }}>
                <div style={{ maxWidth: 900, margin: '0 auto' }}>
                    <h2 style={{ textAlign: 'center', fontSize: 'var(--text-3xl)', marginBottom: '3rem', fontFamily: 'var(--font-display)' }}>
                        How It <span style={{ color: 'var(--accent-text)' }}>Works</span>
                    </h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        {steps.map((s, i) => (
                            <div key={i} style={{
                                display: 'flex', gap: '1.5rem', alignItems: 'flex-start',
                                padding: '1.5rem', borderRadius: 'var(--radius-lg)',
                                background: 'var(--bg-elevated)', border: '1px solid var(--border)'
                            }}>
                                <div style={{
                                    fontFamily: 'var(--font-mono)', fontSize: 'var(--text-3xl)', fontWeight: 700,
                                    color: 'var(--border-strong)', minWidth: 50
                                }}>
                                    {s.num}
                                </div>
                                <div>
                                    <h3 style={{ fontSize: 'var(--text-lg)', marginBottom: '0.5rem', fontFamily: 'var(--font-display)' }}>{s.title}</h3>
                                    <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>{s.desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* CTA */}
            <section style={{ padding: '6rem 2rem', textAlign: 'center', position: 'relative', zIndex: 1 }}>
                <h2 style={{ fontSize: 'var(--text-3xl)', marginBottom: '1rem', fontFamily: 'var(--font-display)' }}>
                    Ready to <span style={{ color: 'var(--accent-text)' }}>Unlock Revenue</span>?
                </h2>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', fontSize: 'var(--text-base)' }}>
                    Start analyzing your menu in under 3 minutes.
                </p>
                <Link to="/signup" className="btn btn-primary btn-lg animate-pulse-accent">
                    Get Started Free <ChevronRight size={18} />
                </Link>
            </section>

            {/* Footer */}
            <footer style={{
                padding: '2rem', textAlign: 'center', borderTop: '1px solid var(--border)',
                position: 'relative', zIndex: 1
            }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <Sparkles size={16} color="var(--accent)" />
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--accent-text)' }}>PetpoojaPulse</span>
                </div>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                    Revenue Intelligence for Indian Restaurants — Petpooja Hackathon Track
                </p>
            </footer>
        </div>
    );
}
