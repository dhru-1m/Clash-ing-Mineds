import React, { useState } from 'react'
import CustomerOrder from './pages/CustomerOrder.jsx'
import RestaurantDashboard from './pages/RestaurantDashboard.jsx'
import './App.css'

export default function App() {
  const [view, setView] = useState('restaurant')

  return (
    <div className="app-shell">
      <nav className="top-nav">
        <span className="nav-brand">🌶️ Spice Route Kitchen</span>
        <div className="nav-tabs">
          <button
            className={`nav-tab ${view === 'restaurant' ? 'active' : ''}`}
            onClick={() => setView('restaurant')}>
            🏪 Restaurant
          </button>
          <button
            className={`nav-tab ${view === 'customer' ? 'active' : ''}`}
            onClick={() => setView('customer')}>
            🛒 Customer Order
          </button>
        </div>
        <div className="nav-status">
          <span className="nav-live-dot" />
          LIVE
        </div>
      </nav>

      <main className="app-main">
        {view === 'restaurant'
          ? <RestaurantDashboard />
          : <CustomerOrder />
        }
      </main>
    </div>
  )
}
