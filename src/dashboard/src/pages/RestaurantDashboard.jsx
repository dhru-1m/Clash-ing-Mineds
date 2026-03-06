import React, { useState, useEffect, useRef, useCallback } from 'react'
import './RestaurantDashboard.css'

const API = 'http://localhost:8000/api/v1'
const WS = 'ws://localhost:8000/ws/orders'

function fmt(n) {
    return n >= 1000 ? `₹${(n / 1000).toFixed(1)}k` : `₹${Math.round(n)}`
}

function timeAgo(iso) {
    const s = Math.floor((Date.now() - new Date(iso)) / 1000)
    if (s < 60) return `${s}s ago`
    if (s < 3600) return `${Math.floor(s / 60)}m ago`
    return `${Math.floor(s / 3600)}h ago`
}

function fmtTime(iso) {
    return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

// ── Column config ─────────────────────────────────────────────────────────────
const COLS = [
    { key: 'pending', label: 'PENDING', icon: '🕐', statuses: ['sent_to_kitchen'] },
    { key: 'confirmed', label: 'CONFIRMED', icon: '✅', statuses: ['confirmed'] },
    { key: 'preparing', label: 'PREPARING', icon: '🍳', statuses: ['preparing'] },
    { key: 'completed', label: 'COMPLETED', icon: '✓', statuses: ['ready', 'served'] },
]

// ── Actions per status ────────────────────────────────────────────────────────
const ACTIONS = {
    sent_to_kitchen: { label: 'Confirm Order', icon: '✅', next: 'confirmed', cls: 'confirm' },
    confirmed: { label: 'Start Preparing', icon: '🍳', next: 'preparing', cls: 'start' },
    preparing: { label: 'Mark Done', icon: '✓', next: 'ready', cls: 'done' },
    ready: { label: 'Mark Served', icon: '🍽️', next: 'served', cls: 'served' },
    served: { label: null, icon: null, next: null, cls: null },
}

export default function RestaurantDashboard() {
    const [kots, setKots] = useState([])
    const [analytics, setAnalytics] = useState(null)
    const [lastUpdate, setLastUpdate] = useState(null)
    const [counter, setCounter] = useState(0)  // force re-render for timeAgo
    const wsRef = useRef(null)

    const fetchAll = useCallback(async () => {
        try {
            const [ordResp, anlResp] = await Promise.all([
                fetch(`${API}/orders`),
                fetch(`${API}/analytics/summary`),
            ])
            const ordData = await ordResp.json()
            const anlData = await anlResp.json()
            setKots(ordData.kots || [])
            setAnalytics(anlData)
            setLastUpdate(new Date())
        } catch (_) { }
    }, [])

    useEffect(() => {
        fetchAll()
        const poll = setInterval(fetchAll, 10000)
        const tick = setInterval(() => setCounter(c => c + 1), 5000)
        return () => { clearInterval(poll); clearInterval(tick) }
    }, [fetchAll])

    // Live WebSocket
    useEffect(() => {
        const connect = () => {
            const ws = new WebSocket(WS)
            wsRef.current = ws
            ws.onmessage = () => fetchAll()
            ws.onclose = () => setTimeout(connect, 3000)
        }
        connect()
        return () => wsRef.current?.close()
    }, [fetchAll])

    const updateStatus = async (kotId, newStatus) => {
        // Optimistic
        setKots(prev => prev.map(k =>
            k.kot_id === kotId ? { ...k, status: newStatus, updated_at: new Date().toISOString() } : k
        ))
        await fetch(`${API}/orders/${kotId}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus }),
        })
        fetchAll()
    }

    const cancelOrder = (kotId) => updateStatus(kotId, 'cancelled')

    // ── Metrics ───────────────────────────────────────────────────────────────
    const revenue = analytics?.total_revenue_today || 0
    const orders = analytics?.total_orders_today || 0
    const aov = analytics?.average_order_value || 0
    const activeKots = kots.filter(k => !['served', 'cancelled'].includes(k.status))
    const avgPrep = activeKots.length
        ? Math.round(activeKots.reduce((s, k) => s + (k.estimated_prep_minutes || 15), 0) / activeKots.length)
        : 15

    // ── Partition ─────────────────────────────────────────────────────────────
    const getColKots = (col) =>
        kots
            .filter(k => col.statuses.includes(k.status))
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))

    // Assign sequential order numbers based on creation order
    const sorted = [...kots].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    const orderNum = Object.fromEntries(sorted.map((k, i) => [k.kot_id, i + 1]))

    const liveCount = kots.filter(k => ['sent_to_kitchen', 'confirmed', 'preparing'].includes(k.status)).length

    return (
        <div className="rd-root">

            {/* Metrics */}
            <div className="rd-metrics">
                <div className="rd-metric-card revenue">
                    <span className="rd-metric-icon">💰</span>
                    <div>
                        <span className="rd-metric-label">Today's Revenue</span>
                        <span className="rd-metric-value">{fmt(revenue)}</span>
                    </div>
                </div>
                <div className="rd-metric-card orders">
                    <span className="rd-metric-icon">🧾</span>
                    <div>
                        <span className="rd-metric-label">Total Orders</span>
                        <span className="rd-metric-value">{orders}</span>
                    </div>
                </div>
                <div className="rd-metric-card aov">
                    <span className="rd-metric-icon">📊</span>
                    <div>
                        <span className="rd-metric-label">Avg Order Value</span>
                        <span className="rd-metric-value">{fmt(aov)}</span>
                    </div>
                </div>
                <div className="rd-metric-card prep">
                    <span className="rd-metric-icon">⏱️</span>
                    <div>
                        <span className="rd-metric-label">Avg Prep Time</span>
                        <span className="rd-metric-value">{avgPrep}<span className="rd-metric-unit"> min</span></span>
                    </div>
                </div>
            </div>

            {/* Live Orders Header */}
            <div className="rd-board-header">
                <div className="rd-board-title-row">
                    <h2 className="rd-board-title">Live Orders</h2>
                    {liveCount > 0 && <span className="rd-live-count">{liveCount}</span>}
                </div>
                <div className="rd-board-meta">
                    {lastUpdate && (
                        <span className="rd-updated">Updated {fmtTime(lastUpdate)} · auto-refreshes every 10s</span>
                    )}
                    <button className="rd-refresh-btn" onClick={fetchAll}>↻ Refresh</button>
                </div>
            </div>

            {/* Kanban */}
            <div className="rd-board">
                {COLS.map(col => {
                    const colKots = getColKots(col)
                    const isCompleted = col.key === 'completed'
                    return (
                        <div key={col.key} className={`rd-col rd-col-${col.key}`}>
                            <div className="rd-col-header">
                                <span className="rd-col-title">
                                    <span className="rd-col-icon">{col.icon}</span>
                                    {col.label}
                                </span>
                                <span className="rd-col-count">{colKots.length}</span>
                            </div>
                            <div className="rd-col-cards">
                                {colKots.length === 0 && (
                                    <div className="rd-col-empty">
                                        {isCompleted ? 'No completed orders yet' : 'No orders'}
                                    </div>
                                )}
                                {colKots.map(kot => (
                                    <OrderCard
                                        key={kot.kot_id}
                                        kot={kot}
                                        num={orderNum[kot.kot_id] || '?'}
                                        isCompleted={isCompleted}
                                        onAction={updateStatus}
                                        onCancel={cancelOrder}
                                    />
                                ))}
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

// ── Order Card ────────────────────────────────────────────────────────────────
function OrderCard({ kot, num, isCompleted, onAction, onCancel }) {
    const action = ACTIONS[kot.status]
    const items = kot.items || []
    const isrc = kot.order_id?.includes('CUST') ? 'Kiosk' : 'Voice'

    const STATUS_COLORS = {
        sent_to_kitchen: { bg: '#ff6b3520', color: '#ff6b35', label: 'Pending' },
        confirmed: { bg: '#7b61ff20', color: '#7b61ff', label: 'Confirmed' },
        preparing: { bg: '#f5c54220', color: '#f5c542', label: 'Preparing' },
        ready: { bg: '#2ecc7120', color: '#2ecc71', label: 'Ready' },
        served: { bg: '#00c9a720', color: '#00c9a7', label: 'Served' },
        cancelled: { bg: '#ff475720', color: '#ff4757', label: 'Cancelled' },
    }
    const sc = STATUS_COLORS[kot.status] || STATUS_COLORS.served

    return (
        <div className={`rd-order-card ${isCompleted ? 'rd-order-card--done' : ''}`}>

            {/* Card header */}
            <div className="rd-card-head">
                <div className="rd-card-head-left">
                    <span className="rd-order-num"># <strong>#{num}</strong></span>
                    <span className="rd-card-source">{isrc}</span>
                    <span className="rd-status-badge" style={{ background: sc.bg, color: sc.color }}>
                        {sc.label}
                    </span>
                </div>
                <span className="rd-time-ago">{timeAgo(kot.created_at)}</span>
            </div>

            {/* Items */}
            <div className="rd-card-items">
                {items.slice(0, 5).map((it, i) => (
                    <div key={i} className="rd-card-item-row">
                        <span className="rd-item-qty">{it.quantity}×</span>
                        <span className="rd-item-name">{it.item_name}</span>
                        <span className="rd-item-price">₹{it.line_total?.toFixed(0) || (it.unit_price * it.quantity).toFixed(0)}</span>
                    </div>
                ))}
                {items.length > 5 && (
                    <div className="rd-item-more">+{items.length - 5} more items</div>
                )}
            </div>

            {/* Footer: total + buttons */}
            <div className="rd-card-footer">
                <div className="rd-card-total">
                    <span className="rd-total-label">Total:</span>
                    <span className="rd-total-value">₹{kot.total_value?.toFixed(0)}</span>
                </div>

                {!isCompleted && (
                    <div className="rd-card-actions">
                        <button className="rd-btn rd-btn-cancel" onClick={() => onCancel(kot.kot_id)}>
                            <span className="rd-btn-icon">⊗</span> Cancel
                        </button>
                        {action?.next && (
                            <button className={`rd-btn rd-btn-action rd-btn-${action.cls}`}
                                onClick={() => onAction(kot.kot_id, action.next)}>
                                <span className="rd-btn-icon">{action.icon}</span>
                                {action.label}
                            </button>
                        )}
                    </div>
                )}

                {isCompleted && (
                    <div className="rd-completed-tag">
                        {kot.status === 'served' ? '✓ Served' : '✓ Ready'}
                    </div>
                )}
            </div>
        </div>
    )
}
