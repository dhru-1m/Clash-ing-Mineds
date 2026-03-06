import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Sparkles, Eye, EyeOff, BarChart3, TrendingUp, Zap } from 'lucide-react';

export default function Login() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [form, setForm] = useState({ email: '', password: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPw, setShowPw] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const result = await login(form.email, form.password);
            if (result.user?.role === 'customer') {
                navigate('/order');
            } else {
                navigate('/dashboard');
            }
        } catch (err) {
            setError(err.response?.data?.error || 'Login failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ display: 'flex', minHeight: '100vh' }}>
            {/* Left panel */}
            <div style={{
                flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                background: 'var(--bg-sidebar)', padding: '3rem', position: 'relative', overflow: 'hidden'
            }} className="hidden-mobile">
                <div style={{
                    position: 'absolute', width: 400, height: 400, borderRadius: '50%',
                    background: 'radial-gradient(circle, var(--accent-subtle) 0%, transparent 70%)',
                    top: '20%', left: '30%'
                }} />
                <div style={{ position: 'relative', zIndex: 1, textAlign: 'center', maxWidth: 400 }}>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginBottom: '2rem' }}>
                        <div style={{ width: 60, height: 60, borderRadius: 'var(--radius-md)', background: 'var(--accent-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <BarChart3 size={28} color="var(--accent)" />
                        </div>
                        <div style={{ width: 60, height: 60, borderRadius: 'var(--radius-md)', background: 'var(--pop-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <TrendingUp size={28} color="var(--pop)" />
                        </div>
                        <div style={{ width: 60, height: 60, borderRadius: 'var(--radius-md)', background: 'var(--success-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Zap size={28} color="var(--success)" />
                        </div>
                    </div>
                    <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-3xl)', marginBottom: '1rem', color: '#EEF0F6' }}>
                        Revenue Intelligence <span style={{ color: 'var(--accent)' }}>Awaits</span>
                    </h2>
                    <p style={{ color: '#9AA5BE', lineHeight: 1.7 }}>
                        Unlock hidden profits in your menu data with AI-powered analysis.
                    </p>
                </div>
            </div>

            {/* Right panel */}
            <div style={{
                flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                padding: '3rem', background: 'var(--bg-primary)', minWidth: 0
            }}>
                <div style={{ width: '100%', maxWidth: 400 }}>
                    <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '2rem' }}>
                        <Sparkles size={22} color="var(--accent)" />
                        <span style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-xl)', fontWeight: 700, color: 'var(--accent-text)' }}>
                            PetpoojaPulse
                        </span>
                    </Link>

                    <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-3xl)', marginBottom: '0.5rem' }}>Welcome back</h1>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', fontSize: 'var(--text-sm)' }}>Sign in to your dashboard</p>

                    {error && (
                        <div style={{
                            padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)',
                            background: 'var(--danger-subtle)', color: 'var(--danger)',
                            fontSize: 'var(--text-sm)', marginBottom: '1rem', border: '1px solid var(--danger)'
                        }}>{error}</div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div style={{ marginBottom: '1.25rem' }}>
                            <label className="input-label">Email</label>
                            <input type="email" className="input" placeholder="you@restaurant.com" value={form.email}
                                onChange={e => setForm({ ...form, email: e.target.value })} required id="login-email" />
                        </div>
                        <div style={{ marginBottom: '1.5rem' }}>
                            <label className="input-label">Password</label>
                            <div style={{ position: 'relative' }}>
                                <input type={showPw ? 'text' : 'password'} className="input" placeholder="••••••••" value={form.password}
                                    onChange={e => setForm({ ...form, password: e.target.value })} required id="login-password" />
                                <button type="button" onClick={() => setShowPw(!showPw)} style={{
                                    position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                                    background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)'
                                }}>
                                    {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                        </div>
                        <button type="submit" className="btn btn-primary" disabled={loading} id="login-submit"
                            style={{ width: '100%', fontSize: 'var(--text-base)' }}>
                            {loading ? 'Signing in...' : 'Sign In'}
                        </button>
                    </form>

                    <p style={{ textAlign: 'center', marginTop: '1.5rem', color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>
                        Don't have an account?{' '}
                        <Link to="/signup" style={{ color: 'var(--accent-text)', textDecoration: 'none', fontWeight: 600 }}>Sign Up</Link>
                    </p>
                </div>
            </div>

            <style>{`
        @media (max-width: 768px) { .hidden-mobile { display: none !important; } }
      `}</style>
        </div>
    );
}
