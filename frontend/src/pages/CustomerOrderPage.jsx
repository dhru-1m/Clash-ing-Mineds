import { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../hooks/useTheme.js';
import CustomerMenuPanel from '../components/menu/CustomerMenuPanel.jsx';
import { LogOut, Moon, Sun, Sparkles, ShoppingCart, Mic, MicOff, Trash2, Plus, Minus, CheckCircle, RotateCcw } from 'lucide-react';

const API = '/api';
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
const hasMic = Boolean(SpeechRec);

// ── Mic pulse animation injected once ──────────────────────────
const style = document.createElement('style');
style.textContent = `
  @keyframes micPulse { 0%,100%{transform:scale(1);box-shadow:0 0 0 0 rgba(239,68,68,0.5)} 50%{transform:scale(1.08);box-shadow:0 0 0 18px rgba(239,68,68,0)} }
  @keyframes micWave  { 0%,100%{transform:scaleY(0.3)} 50%{transform:scaleY(1)} }
  .mic-btn-idle  { transition: transform 0.2s, box-shadow 0.2s; }
  .mic-btn-idle:hover { transform:scale(1.05); box-shadow:0 0 0 8px rgba(232,151,44,0.15); }
  .mic-btn-rec   { animation: micPulse 1.4s ease-in-out infinite; }
  .mic-bar { display:inline-block; width:4px; border-radius:4px; background:#ef4444; margin:0 2px; animation: micWave 0.8s ease-in-out infinite; }
  .mic-bar:nth-child(2){animation-delay:0.1s} .mic-bar:nth-child(3){animation-delay:0.2s}
  .mic-bar:nth-child(4){animation-delay:0.15s} .mic-bar:nth-child(5){animation-delay:0.05s}
`;
if (!document.head.querySelector('#voice-style')) { style.id = 'voice-style'; document.head.appendChild(style); }

export default function CustomerOrderPage() {
    const { user, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();

    // ── Tab ─────────────────────────────────────────────────────
    const [orderMode, setOrderMode] = useState('menu'); // 'menu' | 'voice'

    // ── Cart state ───────────────────────────────────────────────
    const [cart, setCart] = useState([]);
    const [cartOrderStatus, setCartOrderStatus] = useState(null); // null|loading|success|error
    const [cartError, setCartError] = useState('');

    // ── Voice state ──────────────────────────────────────────────
    const [voiceStep, setVoiceStep] = useState('idle'); // idle | recording | processing | done | error
    const [liveText, setLiveText] = useState('');
    const [finalTranscript, setFinalTranscript] = useState('');
    const [voiceResult, setVoiceResult] = useState(null);
    const [voiceError, setVoiceError] = useState('');
    const [recSeconds, setRecSeconds] = useState(0);
    const [language, setLanguage] = useState('auto');

    const recogRef = useRef(null);
    const timerRef = useRef(null);
    const finalRef = useRef('');

    useEffect(() => () => { recogRef.current?.stop(); clearInterval(timerRef.current); }, []);

    const handleLogout = async () => { await logout(); navigate('/login'); };

    // ─────────────────── CART LOGIC ──────────────────────────────
    const addToCart = useCallback((item) => {
        setCart(prev => {
            const ex = prev.find(c => c.item.sku_id === item.sku_id);
            if (ex) return prev.map(c => c.item.sku_id === item.sku_id ? { ...c, quantity: c.quantity + 1 } : c);
            return [...prev, { item, quantity: 1 }];
        });
    }, []);

    const changeQty = useCallback((skuId, delta) => {
        setCart(prev => prev.map(c => c.item.sku_id === skuId ? { ...c, quantity: c.quantity + delta } : c).filter(c => c.quantity > 0));
    }, []);

    const removeFromCart = useCallback((skuId) => setCart(prev => prev.filter(c => c.item.sku_id !== skuId)), []);
    const clearCart = () => setCart([]);
    const cartTotal = cart.reduce((s, c) => s + c.item.price * c.quantity, 0);
    const cartCount = cart.reduce((s, c) => s + c.quantity, 0);

    const placeCartOrder = async () => {
        if (!cart.length) return;
        setCartOrderStatus('loading'); setCartError('');
        try {
            const items = cart.map(c => ({ item_name: c.item.item_name, quantity: c.quantity, price: c.item.price, line_total: c.item.price * c.quantity, sku_id: c.item.sku_id }));
            const resp = await fetch(`${API}/orders`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ source: 'manual', items, subtotal: cartTotal, total_value: cartTotal, status: 'pending', language_detected: 'manual', tableNumber: 'Dine-in' }),
            });
            const data = await resp.json();
            if (!resp.ok) throw new Error(data.error || 'Order failed');
            setCart([]); setCartOrderStatus('success');
            setTimeout(() => setCartOrderStatus(null), 4000);
        } catch (e) { setCartError(e.message); setCartOrderStatus('error'); }
    };

    // ─────────────────── VOICE LOGIC ─────────────────────────────
    const LANG_BCP47 = { english: 'en-IN', hindi: 'hi-IN', hinglish: 'hi-IN', auto: 'en-IN' };

    const startRecording = useCallback(() => {
        if (!hasMic) { setVoiceError('Microphone not supported. Use Chrome or Edge.'); return; }
        setVoiceError(''); setLiveText(''); finalRef.current = '';
        const recog = new SpeechRec();
        recog.lang = LANG_BCP47[language] || 'en-IN';
        recog.continuous = true; recog.interimResults = true;
        recog.onresult = (evt) => {
            let interim = '', finalChunk = '';
            for (let i = evt.resultIndex; i < evt.results.length; i++) {
                const t = evt.results[i][0].transcript;
                if (evt.results[i].isFinal) finalChunk += t + ' '; else interim += t;
            }
            if (finalChunk) finalRef.current += finalChunk;
            setLiveText(finalRef.current + interim);
        };
        recog.onerror = (e) => {
            if (e.error === 'no-speech') return;
            if (e.error === 'not-allowed') { clearInterval(timerRef.current); setVoiceError('Mic permission denied. Allow microphone in your browser.'); setVoiceStep('error'); }
        };
        recog.onend = () => { if (recogRef.current) try { recog.start(); } catch (_) { } };
        recog.start(); recogRef.current = recog;
        setVoiceStep('recording'); let sec = 0;
        timerRef.current = setInterval(() => { sec++; setRecSeconds(sec); }, 1000);
    }, [language]);

    const stopAndProcess = useCallback(async () => {
        clearInterval(timerRef.current);
        const r = recogRef.current; recogRef.current = null; r?.stop();
        const text = (finalRef.current || liveText).trim();
        if (!text) { setVoiceStep('idle'); setVoiceError('Nothing heard — tap the mic and speak clearly.'); return; }
        setFinalTranscript(text); setVoiceStep('processing');
        try {
            const resp = await fetch(`${API}/voice/order`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ transcript: text, language }),
            });
            const data = await resp.json();
            if (!resp.ok || !data.success) throw new Error(data.response_text || data.error || 'Could not process order');
            setVoiceResult(data); setVoiceStep('done');
        } catch (e) { setVoiceError(e.message); setVoiceStep('error'); }
    }, [liveText, language]);

    const resetVoice = () => {
        recogRef.current?.stop(); clearInterval(timerRef.current); recogRef.current = null;
        setVoiceStep('idle'); setLiveText(''); setFinalTranscript(''); setVoiceResult(null); setVoiceError(''); setRecSeconds(0); finalRef.current = '';
    };

    // ─────────────────── RENDER ───────────────────────────────────
    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', display: 'flex', flexDirection: 'column' }}>

            {/* ── Top Nav ── */}
            <header style={{ background: 'var(--bg-sidebar)', borderBottom: '1px solid var(--border)', padding: '0.75rem 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <Sparkles size={22} color="#E8972C" />
                    <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 700, color: '#FFB84D' }}>Spice Route Kitchen</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    {/* Mode toggle */}
                    <div style={{ display: 'flex', background: '#1A2235', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', overflow: 'hidden' }}>
                        {[{ id: 'menu', label: '🍽️ Menu' }, { id: 'voice', label: '🎙️ Voice' }].map(m => (
                            <button key={m.id} onClick={() => { setOrderMode(m.id); if (m.id !== 'voice') resetVoice(); }}
                                style={{ padding: '0.4rem 1rem', fontSize: 'var(--text-xs)', fontWeight: 600, background: orderMode === m.id ? 'rgba(232,151,44,0.18)' : 'transparent', color: orderMode === m.id ? '#FFB84D' : '#9AA5BE', border: 'none', cursor: 'pointer' }}>
                                {m.label}
                            </button>
                        ))}
                    </div>
                    {user && <span style={{ fontSize: 'var(--text-sm)', color: '#9AA5BE' }}>👋 {user.name?.split(' ')[0]}</span>}
                    <button onClick={toggleTheme} style={{ background: '#232B3E', border: '1px solid #2A3449', borderRadius: 'var(--radius-md)', padding: '0.4rem 0.6rem', cursor: 'pointer', display: 'flex', alignItems: 'center', color: '#9AA5BE' }}>
                        {theme === 'dark' ? <Sun size={16} color="#FBBF24" /> : <Moon size={16} color="#2DD4BF" />}
                    </button>
                    <button onClick={handleLogout} style={{ background: 'transparent', border: '1px solid #3A4A68', borderRadius: 'var(--radius-md)', padding: '0.4rem 0.6rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#9AA5BE', fontSize: 'var(--text-sm)' }}>
                        <LogOut size={14} /> Logout
                    </button>
                </div>
            </header>

            {/* ── Main ── */}
            <main style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

                {/* ════════ MENU + CART ════════ */}
                {orderMode === 'menu' && (
                    <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
                        {/* Left: Menu */}
                        <div style={{ flex: 1, overflow: 'auto', padding: '1.5rem' }}>
                            <CustomerMenuPanel onAddItem={addToCart} />
                        </div>

                        {/* Right: Cart */}
                        <div style={{ width: 340, flexShrink: 0, background: 'var(--bg-elevated)', borderLeft: '1px solid var(--border)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                            <div style={{ padding: '1.25rem 1.25rem 0.75rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <ShoppingCart size={18} color="#E8972C" />
                                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 'var(--text-base)' }}>Your Order</span>
                                    {cartCount > 0 && <span style={{ background: '#f97316', color: 'white', borderRadius: '10px', padding: '1px 7px', fontSize: '11px', fontWeight: 700 }}>{cartCount}</span>}
                                </div>
                                {cart.length > 0 && (
                                    <button onClick={clearCart} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        <Trash2 size={12} /> Clear
                                    </button>
                                )}
                            </div>

                            {/* Success toast */}
                            {cartOrderStatus === 'success' && (
                                <div style={{ margin: '0.75rem 1.25rem', background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 'var(--radius-md)', padding: '0.75rem', textAlign: 'center', fontSize: '13px', color: '#22c55e', fontWeight: 600 }}>
                                    ✅ Order sent to kitchen!
                                </div>
                            )}

                            <div style={{ flex: 1, overflowY: 'auto', padding: '0.75rem 1.25rem' }}>
                                {cart.length === 0 ? (
                                    <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
                                        <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>🛒</div>
                                        <p style={{ fontSize: 'var(--text-sm)' }}>Browse the menu and tap <strong>+ Add</strong> to build your order</p>
                                    </div>
                                ) : cart.map(({ item, quantity }) => (
                                    <div key={item.sku_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.item_name}</div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>₹{item.price} × {quantity} = <strong style={{ color: 'var(--text-primary)' }}>₹{item.price * quantity}</strong></div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: '12px', flexShrink: 0 }}>
                                            <button onClick={() => changeQty(item.sku_id, -1)} style={{ width: 24, height: 24, borderRadius: '50%', border: '1px solid var(--border)', background: 'var(--bg-primary)', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Minus size={12} /></button>
                                            <span style={{ fontSize: 'var(--text-sm)', fontWeight: 700, minWidth: 16, textAlign: 'center' }}>{quantity}</span>
                                            <button onClick={() => changeQty(item.sku_id, +1)} style={{ width: 24, height: 24, borderRadius: '50%', border: '1px solid var(--border)', background: 'var(--bg-primary)', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Plus size={12} /></button>
                                            <button onClick={() => removeFromCart(item.sku_id)} style={{ width: 24, height: 24, borderRadius: '50%', border: 'none', background: 'rgba(239,68,68,0.1)', color: '#ef4444', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: 2 }}><Trash2 size={11} /></button>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {cart.length > 0 && (
                                <div style={{ padding: '1rem 1.25rem', borderTop: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                                        <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>Total</span>
                                        <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#FFB84D' }}>₹{cartTotal}</span>
                                    </div>
                                    {cartOrderStatus === 'error' && <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.75rem', fontSize: '12px', color: '#ef4444', marginBottom: '0.75rem' }}>{cartError}</div>}
                                    <button onClick={placeCartOrder} disabled={cartOrderStatus === 'loading'}
                                        style={{ width: '100%', padding: '0.8rem', background: cartOrderStatus === 'loading' ? 'rgba(232,151,44,0.4)' : 'linear-gradient(135deg,#E8972C,#FFB84D)', border: 'none', borderRadius: 'var(--radius-md)', color: '#1A0D00', fontWeight: 700, fontSize: 'var(--text-sm)', cursor: cartOrderStatus === 'loading' ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                        {cartOrderStatus === 'loading' ? '⏳ Placing Order...' : <><CheckCircle size={16} /> Place Order</>}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ════════ VOICE MODE ════════ */}
                {orderMode === 'voice' && (
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem', gap: '2rem' }}>

                        {/* Language selector */}
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                            {[['auto', '🌐 Auto'], ['english', '🇬🇧 English'], ['hindi', '🇮🇳 Hindi'], ['hinglish', '🔀 Hinglish']].map(([k, v]) => (
                                <button key={k} onClick={() => setLanguage(k)} disabled={voiceStep === 'recording'}
                                    style={{ padding: '0.35rem 0.9rem', borderRadius: '20px', fontSize: '12px', fontWeight: 500, border: `1px solid ${language === k ? 'rgba(232,151,44,0.4)' : 'var(--border)'}`, background: language === k ? 'rgba(232,151,44,0.15)' : 'transparent', color: language === k ? '#FFB84D' : 'var(--text-secondary)', cursor: voiceStep === 'recording' ? 'not-allowed' : 'pointer' }}>
                                    {v}
                                </button>
                            ))}
                        </div>

                        {/* ── IDLE ── */}
                        {voiceStep === 'idle' && (
                            <div style={{ textAlign: 'center' }}>
                                {!hasMic && (
                                    <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--radius-md)', padding: '0.75rem 1.5rem', color: '#ef4444', marginBottom: '1.5rem', fontSize: '13px' }}>
                                        🚫 Microphone not supported — use Chrome or Edge browser
                                    </div>
                                )}
                                {voiceError && (
                                    <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--radius-md)', padding: '0.75rem 1.5rem', color: '#ef4444', marginBottom: '1.5rem', fontSize: '13px' }}>{voiceError}</div>
                                )}
                                <button onClick={startRecording} disabled={!hasMic} className="mic-btn-idle"
                                    style={{ width: 100, height: 100, borderRadius: '50%', background: 'linear-gradient(135deg,#E8972C,#FFB84D)', border: 'none', cursor: hasMic ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                                    <Mic size={40} color="#1A0D00" />
                                </button>
                                <p style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.5rem' }}>Tap to Start Speaking</p>
                                <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Orders in English, Hindi or Hinglish</p>
                                <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '0.5rem', fontStyle: 'italic' }}>"2 paneer butter masala aur ek naan"</p>
                            </div>
                        )}

                        {/* ── RECORDING ── */}
                        {voiceStep === 'recording' && (
                            <div style={{ textAlign: 'center', maxWidth: 520, width: '100%' }}>
                                {/* Pulsing mic */}
                                <button onClick={stopAndProcess} className="mic-btn-rec"
                                    style={{ width: 100, height: 100, borderRadius: '50%', background: '#ef4444', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
                                    <MicOff size={38} color="white" />
                                </button>

                                {/* Waveform bars */}
                                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', height: 36, marginBottom: '1rem' }}>
                                    {[28, 40, 32, 44, 30].map((h, i) => (
                                        <span key={i} className="mic-bar" style={{ height: h }} />
                                    ))}
                                </div>

                                <p style={{ fontSize: '13px', color: '#ef4444', fontWeight: 700, marginBottom: '1rem' }}>🔴 Listening… {recSeconds}s — tap mic to stop</p>

                                {/* Live transcript */}
                                <div style={{ minHeight: 64, background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '0.75rem 1rem', fontSize: '15px', color: 'var(--text-primary)', textAlign: 'left', lineHeight: 1.6 }}>
                                    {liveText
                                        ? <span>{liveText}</span>
                                        : <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Start speaking…</span>
                                    }
                                </div>
                            </div>
                        )}

                        {/* ── PROCESSING ── */}
                        {voiceStep === 'processing' && (
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ fontSize: '3rem', marginBottom: '1rem', animation: 'spin 1.2s linear infinite', display: 'inline-block' }}>⚙️</div>
                                <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>Processing your order…</p>
                                <p style={{ fontSize: '13px', color: 'var(--text-muted)', fontStyle: 'italic' }}>"{finalTranscript}"</p>
                            </div>
                        )}

                        {/* ── DONE (success) ── */}
                        {voiceStep === 'done' && voiceResult && (
                            <div style={{ textAlign: 'center', maxWidth: 440, width: '100%' }}>
                                <div style={{ fontSize: '3.5rem', marginBottom: '0.75rem' }}>🎉</div>
                                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', color: '#22c55e', marginBottom: '0.25rem' }}>Order Placed!</h2>
                                <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>KOT: <code style={{ color: '#FFB84D' }}>{voiceResult.kot_id}</code></p>

                                {/* Order summary */}
                                <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '1rem', textAlign: 'left', marginBottom: '1.5rem' }}>
                                    {voiceResult.order?.items?.map((item, i) => (
                                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '0.4rem' }}>
                                            <span>{item.quantity}× {item.item_name}</span>
                                            <span style={{ color: 'var(--text-secondary)' }}>₹{item.line_total?.toFixed(0)}</span>
                                        </div>
                                    ))}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
                                        <span>Total</span>
                                        <span style={{ color: '#FFB84D' }}>₹{voiceResult.order?.total_value?.toFixed(0)}</span>
                                    </div>
                                </div>

                                <button onClick={resetVoice}
                                    style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '0 auto', background: 'rgba(232,151,44,0.15)', border: '1px solid rgba(232,151,44,0.3)', color: '#FFB84D', borderRadius: 'var(--radius-md)', padding: '0.65rem 1.75rem', fontWeight: 600, fontSize: '14px', cursor: 'pointer' }}>
                                    <RotateCcw size={16} /> New Voice Order
                                </button>
                            </div>
                        )}

                        {/* ── ERROR ── */}
                        {voiceStep === 'error' && (
                            <div style={{ textAlign: 'center', maxWidth: 400 }}>
                                <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>😕</div>
                                <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>Couldn't process order</p>
                                <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--radius-md)', padding: '0.75rem', fontSize: '13px', color: '#ef4444', marginBottom: '1.5rem' }}>
                                    {voiceError}
                                </div>
                                <button onClick={resetVoice}
                                    style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '0 auto', background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', borderRadius: 'var(--radius-md)', padding: '0.65rem 1.75rem', fontWeight: 600, fontSize: '14px', cursor: 'pointer' }}>
                                    <RotateCcw size={16} /> Try Again
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}
