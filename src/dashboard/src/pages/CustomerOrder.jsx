import React, { useState, useRef, useEffect, useCallback } from 'react'
import './CustomerOrder.css'

const API = 'http://localhost:8000/api/v1'

const CAT_EMOJI = {
    Starter: '🍢', Main: '🍛', Bread: '🫓',
    Rice: '🍚', Dessert: '🍮', Beverage: '🥤', Default: '🍽️',
}

// ── TTS helper ────────────────────────────────────────────────────────────────
function speakOrder(cart, menuMap) {
    window.speechSynthesis.cancel()
    const items = Object.values(cart).filter(c => c.qty > 0)
    if (!items.length) return
    const itemStr = items.map(c => `${c.qty} ${c.item.item_name}`).join(', ')
    const total = items.reduce((s, c) => s + c.item.price * c.qty, 0)
    const text = `Your order: ${itemStr}. Total: ${Math.round(total)} rupees.`
    const utt = new SpeechSynthesisUtterance(text)
    utt.rate = 0.88
    utt.pitch = 1.05
    const voices = window.speechSynthesis.getVoices()
    const eng = voices.find(v => v.lang.startsWith('en-IN')) ||
        voices.find(v => v.lang.startsWith('en')) || null
    if (eng) utt.voice = eng
    window.speechSynthesis.speak(utt)
}

// ── Web Speech API ────────────────────────────────────────────────────────────
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition
const hasMic = Boolean(SpeechRec)

export default function CustomerOrder() {
    const [menuItems, setMenuItems] = useState([])
    const [loading, setLoading] = useState(true)
    const [category, setCategory] = useState('All')
    const [cart, setCart] = useState({})  // sku_id → { item, qty }
    const [showModal, setShowModal] = useState(false)
    const [kotResult, setKotResult] = useState(null)
    const [placing, setPlacing] = useState(false)
    const [voiceActive, setVoiceActive] = useState(false)
    const [voiceLive, setVoiceLive] = useState('')
    const recogRef = useRef(null)
    const finalRef = useRef('')

    // ── Fetch menu ─────────────────────────────────────────────────────────────
    useEffect(() => {
        fetch(`${API}/menu`).then(r => r.json()).then(d => {
            setMenuItems(d.menu || [])
            setLoading(false)
        }).catch(() => setLoading(false))
    }, [])

    const categories = ['All', ...Array.from(new Set(menuItems.map(i => i.category))).sort()]
    const visible = category === 'All' ? menuItems : menuItems.filter(i => i.category === category)

    // ── Cart helpers ───────────────────────────────────────────────────────────
    const setQty = useCallback((item, newQty) => {
        setCart(prev => {
            if (newQty <= 0) {
                const { [item.sku_id]: _, ...rest } = prev
                return rest
            }
            return { ...prev, [item.sku_id]: { item, qty: newQty } }
        })
    }, [])

    const getQty = (sku_id) => cart[sku_id]?.qty || 0

    const cartItems = Object.values(cart).filter(c => c.qty > 0)
    const cartTotal = cartItems.reduce((s, c) => s + c.item.price * c.qty, 0)
    const cartCount = cartItems.reduce((s, c) => s + c.qty, 0)

    // ── Voice ordering ─────────────────────────────────────────────────────────
    const startVoice = useCallback(() => {
        if (!hasMic) return
        finalRef.current = ''
        setVoiceLive('')
        const recog = new SpeechRec()
        recog.lang = 'en-IN'
        recog.continuous = true
        recog.interimResults = true
        recog.onresult = (evt) => {
            let interim = '', finalChunk = ''
            for (let i = evt.resultIndex; i < evt.results.length; i++) {
                const t = evt.results[i][0].transcript
                if (evt.results[i].isFinal) finalChunk += t + ' '
                else interim += t
            }
            if (finalChunk) finalRef.current += finalChunk
            setVoiceLive(finalRef.current + interim)
        }
        recog.onerror = () => stopVoice()
        recogRef.current = recog
        recog.start()
        setVoiceActive(true)
    }, [])

    const stopVoice = useCallback(async () => {
        const r = recogRef.current
        recogRef.current = null
        r?.stop()
        setVoiceActive(false)
        const text = (finalRef.current || voiceLive).trim()
        setVoiceLive('')
        if (!text) return

        // /voice/parse — NLU only, does NOT create a KOT
        // The KOT is created exactly once when user clicks Confirm in the modal
        try {
            const resp = await fetch(`${API}/voice/parse`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ transcript: text, language: 'auto' }),
            })
            const data = await resp.json()
            if (data.success && data.items?.length > 0) {
                setCart(prev => {
                    const next = { ...prev }
                    data.items.forEach(it => {
                        const menuItem = menuItems.find(m => m.sku_id === it.sku_id)
                        if (!menuItem) return
                        const existing = next[it.sku_id]
                        if (existing) {
                            next[it.sku_id] = { item: menuItem, qty: existing.qty + it.quantity }
                        } else {
                            next[it.sku_id] = { item: menuItem, qty: it.quantity }
                        }
                    })
                    return next
                })
            }
        } catch (_) { }
    }, [menuItems, voiceLive])

    // ── Place order ────────────────────────────────────────────────────────────
    const confirmOrder = async (finalCart) => {
        if (placing) return   // guard against double-submit
        setPlacing(true)
        const items = Object.values(finalCart).filter(c => c.qty > 0)
        const subtotal = items.reduce((s, c) => s + c.item.price * c.qty, 0)
        const now = new Date()
        const orderId = `ORD_CUST_${now.getTime()}`
        const payload = {
            order_id: orderId,
            session_id: `SESS_${now.getTime()}`,
            source: 'customer_kiosk',
            order_timestamp: now.toISOString(),
            language_detected: 'english',
            items: items.map(c => ({
                sku_id: c.item.sku_id,
                item_name: c.item.item_name,
                quantity: c.qty,
                size: 'regular',
                unit_price: c.item.price,
                line_total: c.item.price * c.qty,
                modifiers: [],
            })),
            subtotal,
            total_value: subtotal,
            upsell: { was_offered: false, was_accepted: false },
            confidence_score: 1.0,
        }
        try {
            const resp = await fetch(`${API}/orders/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            })
            const data = await resp.json()
            setKotResult(data)
        } catch (_) {
            setKotResult({ success: false })
        }
        setPlacing(false)
    }

    const resetOrder = () => {
        setCart({})
        setKotResult(null)
        setShowModal(false)
    }

    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, color: 'var(--text-muted)', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 32 }}>⏳</div>
            <p>Loading menu…</p>
        </div>
    )

    return (
        <div className="co-root">

            {/* Category tabs */}
            <div className="co-cats">
                {categories.map(cat => (
                    <button key={cat} className={`co-cat-btn ${category === cat ? 'active' : ''}`}
                        onClick={() => setCategory(cat)}>
                        {CAT_EMOJI[cat] || '🍽️'} {cat}
                    </button>
                ))}
            </div>

            {/* Body */}
            <div className="co-body">

                {/* Menu grid */}
                <div className="co-grid">
                    {visible.map(item => {
                        const qty = getQty(item.sku_id)
                        return (
                            <div key={item.sku_id} className={`co-item-card ${qty > 0 ? 'in-cart' : ''}`}>
                                <div className="co-item-emoji">{CAT_EMOJI[item.category] || '🍽️'}</div>
                                <div className="co-item-name">{item.item_name}</div>
                                <div className="co-item-price">₹{item.price}</div>
                                <div className="co-item-controls">
                                    {qty > 0 ? (
                                        <>
                                            <button className="co-qty-btn minus" onClick={() => setQty(item, qty - 1)}>−</button>
                                            <span className="co-qty-count">{qty}</span>
                                            <button className="co-qty-btn plus" onClick={() => setQty(item, qty + 1)}>+</button>
                                        </>
                                    ) : (
                                        <button className="co-qty-btn plus" style={{ width: '70px', borderRadius: '8px' }}
                                            onClick={() => setQty(item, 1)}>+ Add</button>
                                    )}
                                </div>
                            </div>
                        )
                    })}
                </div>

                {/* Cart */}
                <div className="co-cart">
                    <div className="co-cart-header">
                        <span className="co-cart-title">🛒 Cart</span>
                        {cartCount > 0 && <span className="co-cart-count">{cartCount} item{cartCount !== 1 ? 's' : ''}</span>}
                    </div>

                    <div className="co-cart-items">
                        {cartItems.length === 0 ? (
                            <div className="co-cart-empty">
                                <div className="co-cart-empty-icon">🛒</div>
                                <p>Your cart is empty</p>
                                <p style={{ marginTop: 4 }}>Tap + on any item</p>
                            </div>
                        ) : cartItems.map(({ item, qty }) => (
                            <div key={item.sku_id} className="co-cart-row">
                                <span className="co-cart-row-name">{item.item_name}</span>
                                <div className="co-cart-row-controls">
                                    <button className="co-mini-btn" onClick={() => setQty(item, qty - 1)}>−</button>
                                    <span className="co-mini-qty">{qty}</span>
                                    <button className="co-mini-btn" onClick={() => setQty(item, qty + 1)}>+</button>
                                </div>
                                <span className="co-cart-row-price">₹{(item.price * qty).toFixed(0)}</span>
                            </div>
                        ))}
                    </div>

                    <div className="co-cart-footer">
                        <div className="co-cart-total-row">
                            <span className="co-cart-total-label">Total</span>
                            <span className="co-cart-total-value">₹{cartTotal.toFixed(0)}</span>
                        </div>

                        {/* Voice button */}
                        {hasMic && (
                            <>
                                <button className={`co-voice-btn ${voiceActive ? 'recording' : ''}`}
                                    onClick={voiceActive ? stopVoice : startVoice}>
                                    {voiceActive ? '⏹ Stop & Add to Cart' : '🎙 Add by Voice'}
                                </button>
                                {voiceLive && <div className="co-voice-live">"{voiceLive}"</div>}
                                {!voiceLive && !voiceActive && <div className="co-voice-hint">Speak item names and quantities</div>}
                            </>
                        )}

                        <button className="co-order-btn"
                            disabled={cartItems.length === 0}
                            onClick={() => { setKotResult(null); setShowModal(true) }}>
                            Place Order →
                        </button>
                    </div>
                </div>
            </div>

            {/* Confirmation Modal */}
            {showModal && (
                <ConfirmModal
                    cart={cart}
                    cartTotal={cartTotal}
                    placing={placing}
                    kotResult={kotResult}
                    onClose={() => setShowModal(false)}
                    onConfirm={confirmOrder}
                    onQtyChange={setQty}
                    onNewOrder={resetOrder}
                />
            )}
        </div>
    )
}

// ── Confirmation Modal Component ──────────────────────────────────────────────
function ConfirmModal({ cart, cartTotal, placing, kotResult, onClose, onConfirm, onQtyChange, onNewOrder }) {
    const [localCart, setLocalCart] = useState(() => ({ ...cart }))
    const [spoken, setSpoken] = useState(false)

    const items = Object.values(localCart).filter(c => c.qty > 0)
    const total = items.reduce((s, c) => s + c.item.price * c.qty, 0)

    // Auto-read aloud when modal opens
    useEffect(() => {
        const timer = setTimeout(() => {
            speak(items, total)
            setSpoken(true)
        }, 400)
        return () => { clearTimeout(timer); window.speechSynthesis.cancel() }
    }, [])

    function speak(items, total) {
        window.speechSynthesis.cancel()
        if (!items.length) return
        const itemStr = items.map(c => `${c.qty} ${c.item.item_name}`).join(', ')
        const text = `Your order: ${itemStr}. Total: ${Math.round(total)} rupees. Shall I confirm?`
        const utt = new SpeechSynthesisUtterance(text)
        utt.rate = 0.88; utt.pitch = 1.05
        const voices = window.speechSynthesis.getVoices()
        const eng = voices.find(v => v.lang.startsWith('en-IN')) || voices.find(v => v.lang.startsWith('en'))
        if (eng) utt.voice = eng
        window.speechSynthesis.speak(utt)
    }

    const changeQty = (item, newQty) => {
        setLocalCart(prev => {
            if (newQty <= 0) {
                const { [item.sku_id]: _, ...rest } = prev
                return rest
            }
            return { ...prev, [item.sku_id]: { item, qty: newQty } }
        })
    }

    if (kotResult?.success) {
        return (
            <div className="co-modal-overlay">
                <div className="co-modal">
                    <div className="co-success">
                        <div className="co-success-icon">✅</div>
                        <h3>Order Placed!</h3>
                        <p className="co-success-kot">KOT: <code>{kotResult.kot_id}</code></p>
                        <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            Estimated time: {kotResult.estimated_prep_minutes} minutes
                        </p>
                        <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            Your order has been sent to the kitchen 🍳
                        </p>
                        <button className="co-new-order-btn" onClick={onNewOrder}>+ New Order</button>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="co-modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="co-modal">
                <div className="co-modal-header">
                    <h2>📋 Confirm Order</h2>
                    <button className="co-modal-tts-btn"
                        onClick={() => speak(items, total)}>
                        🔊 Read Aloud
                    </button>
                </div>

                <div className="co-modal-body">
                    {items.length === 0 ? (
                        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px 0' }}>Cart is empty</p>
                    ) : items.map(({ item, qty }) => (
                        <div key={item.sku_id} className="co-modal-item-row">
                            <div className="co-modal-item-name">{item.item_name}</div>
                            <div className="co-modal-item-price">₹{item.price}</div>
                            <div className="co-modal-qty-wrap">
                                <button className="co-modal-qty-btn" onClick={() => changeQty(item, qty - 1)}>−</button>
                                <span className="co-modal-qty-val">{qty}</span>
                                <button className="co-modal-qty-btn" onClick={() => changeQty(item, qty + 1)}>+</button>
                            </div>
                            <span className="co-modal-line">₹{(item.price * qty).toFixed(0)}</span>
                        </div>
                    ))}
                </div>

                <div className="co-modal-footer">
                    <div className="co-modal-total">
                        <span className="co-modal-total-label">Grand Total</span>
                        <span className="co-modal-total-value">₹{total.toFixed(0)}</span>
                    </div>
                    <div className="co-modal-actions">
                        <button className="co-modal-cancel-btn" onClick={onClose}>← Edit</button>
                        <button className="co-modal-confirm-btn"
                            disabled={placing || items.length === 0}
                            onClick={() => onConfirm(localCart)}>
                            {placing ? '⏳ Placing…' : '✅ Confirm & Send to Kitchen'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}
