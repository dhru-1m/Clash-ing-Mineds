import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Sparkles, Eye, EyeOff, ChefHat, UtensilsCrossed } from 'lucide-react';

export default function Signup() {
    const { register } = useAuth();
    const navigate = useNavigate();
    const [selectedRole, setSelectedRole] = useState('owner');
    const [form, setForm] = useState({
        name: '', restaurantName: '', city: '', email: '', password: '', confirmPassword: ''
    });
    const [errors, setErrors] = useState({});
    const [serverError, setServerError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPw, setShowPw] = useState(false);

    const isCustomer = selectedRole === 'customer';

    const validate = () => {
        const e = {};
        if (!form.name.trim()) e.name = 'Name is required';
        if (!isCustomer && !form.restaurantName.trim()) e.restaurantName = 'Restaurant name is required';
        if (!form.email.trim()) e.email = 'Email is required';
        if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Invalid email';
        if (form.password.length < 6) e.password = 'Min 6 chars';
        if (form.password !== form.confirmPassword) e.confirmPassword = 'Mismatch';
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setServerError('');
        if (!validate()) return;
        setLoading(true);
        try {
            const payload = {
                name: form.name,
                email: form.email,
                password: form.password,
                role: selectedRole,
            };
            if (!isCustomer) {
                payload.restaurantName = form.restaurantName;
                payload.city = form.city;
            }
            const result = await register(payload);
            if (result.user?.role === 'customer') {
                navigate('/order');
            } else {
                navigate('/dashboard');
            }
        } catch (err) {
            setServerError(err.response?.data?.error || 'Registration failed');
        } finally {
            setLoading(false);
        }
    };

    const set = (key, val) => {
        setForm({ ...form, [key]: val });
        if (errors[key]) setErrors({ ...errors, [key]: '' });
    };

    return (
        <div style={{ display: 'flex', minHeight: '100vh' }}>
            {/* Left visual */}
            <div style={{
                flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                background: 'var(--bg-sidebar)', padding: '3rem', position: 'relative', overflow: 'hidden'
            }} className="hidden-mobile">
                <div style={{
                    position: 'absolute', width: 500, height: 500, borderRadius: '50%',
                    background: 'radial-gradient(circle, var(--accent-subtle) 0%, transparent 70%)',
                    top: '10%', right: '10%'
                }} />
                <div style={{ position: 'relative', zIndex: 1, textAlign: 'center', maxWidth: 400 }}>
                    <div style={{
                        width: 80, height: 80, borderRadius: 'var(--radius-lg)', background: 'var(--accent-subtle)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem'
                    }}>
                        {isCustomer
                            ? <UtensilsCrossed size={40} color="var(--accent)" />
                            : <ChefHat size={40} color="var(--accent)" />
                        }
                    </div>
                    <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-3xl)', marginBottom: '1rem', color: '#EEF0F6' }}>
                        {isCustomer ? (
                            <>Order from <span style={{ color: 'var(--accent)' }}>Spice Route</span></>
                        ) : (
                            <>Join <span style={{ color: 'var(--accent)' }}>PetpoojaPulse</span></>
                        )}
                    </h2>
                    <p style={{ color: '#9AA5BE', lineHeight: 1.7, fontSize: 'var(--text-sm)' }}>
                        {isCustomer
                            ? 'Place orders using voice or text. Speak in English, Hindi, or Hinglish!'
                            : 'Start discovering hidden revenue in your menu data. Set up takes less than 2 minutes.'
                        }
                    </p>
                </div>
            </div>

            {/* Form */}
            <div style={{
                flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                padding: '3rem', background: 'var(--bg-primary)', overflow: 'auto'
            }}>
                <div style={{ width: '100%', maxWidth: 400 }}>
                    <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '2rem' }}>
                        <Sparkles size={22} color="var(--accent)" />
                        <span style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-xl)', fontWeight: 700, color: 'var(--accent-text)' }}>PetpoojaPulse</span>
                    </Link>

                    <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-3xl)', marginBottom: '0.5rem' }}>Create account</h1>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: 'var(--text-sm)' }}>Choose how you'd like to use PetpoojaPulse</p>

                    {/* Role Toggle */}
                    <div style={{
                        display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.5rem',
                    }}>
                        <button type="button" onClick={() => setSelectedRole('owner')} style={{
                            padding: '0.9rem 0.75rem',
                            borderRadius: 'var(--radius-md)',
                            border: selectedRole === 'owner' ? '2px solid var(--accent)' : '2px solid var(--border, #2A3449)',
                            background: selectedRole === 'owner' ? 'rgba(232,151,44,0.1)' : 'transparent',
                            cursor: 'pointer',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem',
                            transition: 'all 0.2s ease',
                        }}>
                            <ChefHat size={24} color={selectedRole === 'owner' ? 'var(--accent)' : 'var(--text-muted)'} />
                            <span style={{
                                fontSize: 'var(--text-sm)', fontWeight: 600,
                                color: selectedRole === 'owner' ? 'var(--accent-text, #FFB84D)' : 'var(--text-secondary)',
                            }}>Restaurant Owner</span>
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Analytics & Dashboard</span>
                        </button>
                        <button type="button" onClick={() => setSelectedRole('customer')} style={{
                            padding: '0.9rem 0.75rem',
                            borderRadius: 'var(--radius-md)',
                            border: selectedRole === 'customer' ? '2px solid var(--accent)' : '2px solid var(--border, #2A3449)',
                            background: selectedRole === 'customer' ? 'rgba(232,151,44,0.1)' : 'transparent',
                            cursor: 'pointer',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem',
                            transition: 'all 0.2s ease',
                        }}>
                            <UtensilsCrossed size={24} color={selectedRole === 'customer' ? 'var(--accent)' : 'var(--text-muted)'} />
                            <span style={{
                                fontSize: 'var(--text-sm)', fontWeight: 600,
                                color: selectedRole === 'customer' ? 'var(--accent-text, #FFB84D)' : 'var(--text-secondary)',
                            }}>Customer</span>
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Place Orders</span>
                        </button>
                    </div>

                    {serverError && (
                        <div style={{
                            padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)',
                            background: 'var(--danger-subtle)', color: 'var(--danger)',
                            fontSize: 'var(--text-sm)', marginBottom: '1rem', border: '1px solid var(--danger)'
                        }}>{serverError}</div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div style={{ marginBottom: '1rem' }}>
                            <label className="input-label">Full Name</label>
                            <input className={`input ${errors.name ? 'input-error' : ''}`} placeholder="Your name" value={form.name} onChange={e => set('name', e.target.value)} id="signup-name" />
                            {errors.name && <div className="error-text">{errors.name}</div>}
                        </div>

                        {/* Restaurant fields — only for owners */}
                        {!isCustomer && (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                                <div>
                                    <label className="input-label">Restaurant</label>
                                    <input className={`input ${errors.restaurantName ? 'input-error' : ''}`} placeholder="Your restaurant" value={form.restaurantName} onChange={e => set('restaurantName', e.target.value)} id="signup-restaurant" />
                                    {errors.restaurantName && <div className="error-text">{errors.restaurantName}</div>}
                                </div>
                                <div>
                                    <label className="input-label">City</label>
                                    <input className="input" placeholder="Mumbai, Delhi..." value={form.city} onChange={e => set('city', e.target.value)} id="signup-city" />
                                </div>
                            </div>
                        )}

                        <div style={{ marginBottom: '1rem' }}>
                            <label className="input-label">Email</label>
                            <input type="email" className={`input ${errors.email ? 'input-error' : ''}`} placeholder={isCustomer ? 'you@email.com' : 'you@restaurant.com'} value={form.email} onChange={e => set('email', e.target.value)} id="signup-email" />
                            {errors.email && <div className="error-text">{errors.email}</div>}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                            <div>
                                <label className="input-label">Password</label>
                                <div style={{ position: 'relative' }}>
                                    <input type={showPw ? 'text' : 'password'} className={`input ${errors.password ? 'input-error' : ''}`} placeholder="••••••" value={form.password} onChange={e => set('password', e.target.value)} id="signup-password" />
                                    <button type="button" onClick={() => setShowPw(!showPw)} style={{
                                        position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                                        background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)'
                                    }}>
                                        {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                                {errors.password && <div className="error-text">{errors.password}</div>}
                            </div>
                            <div>
                                <label className="input-label">Confirm</label>
                                <input type={showPw ? 'text' : 'password'} className={`input ${errors.confirmPassword ? 'input-error' : ''}`} placeholder="••••••" value={form.confirmPassword} onChange={e => set('confirmPassword', e.target.value)} id="signup-confirm" />
                                {errors.confirmPassword && <div className="error-text">{errors.confirmPassword}</div>}
                            </div>
                        </div>
                        <button type="submit" className="btn btn-primary" disabled={loading} id="signup-submit"
                            style={{ width: '100%', fontSize: 'var(--text-base)' }}>
                            {loading ? 'Creating account...' : (isCustomer ? 'Create Customer Account' : 'Create Owner Account')}
                        </button>
                    </form>

                    <p style={{ textAlign: 'center', marginTop: '1.5rem', color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>
                        Already have an account?{' '}
                        <Link to="/login" style={{ color: 'var(--accent-text)', textDecoration: 'none', fontWeight: 600 }}>Sign In</Link>
                    </p>
                </div>
            </div>

            <style>{`@media (max-width: 768px) { .hidden-mobile { display: none !important; } }`}</style>
        </div>
    );
}
