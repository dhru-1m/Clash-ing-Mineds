/**
 * Voice controller — proxies POST requests to FastAPI Module 2 (port 8002).
 * GET /menu is now served directly from MongoDB so approved combos/prices are live.
 */

import MenuItem from '../models/MenuItem.model.js';
import { randomBytes } from 'crypto';

const FASTAPI_URL = process.env.FASTAPI_MODULE2_URL || 'http://localhost:8002';

async function proxyToFastAPI(path, body, res) {
    try {
        const response = await fetch(`${FASTAPI_URL}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const data = await response.json();
        if (!response.ok) return res.status(response.status).json(data);
        res.json(data);
    } catch (error) {
        console.error(`FastAPI proxy error (${path}):`, error.message);
        res.status(502).json({
            error: 'Voice service unavailable',
            detail: `Could not reach FastAPI at ${FASTAPI_URL}. Is the voice service running on port 8002?`
        });
    }
}

async function proxyGetToFastAPI(path, res) {
    try {
        const response = await fetch(`${FASTAPI_URL}${path}`, { method: 'GET', headers: { 'Content-Type': 'application/json' } });
        const data = await response.json();
        if (!response.ok) return res.status(response.status).json(data);
        res.json(data);
    } catch (error) {
        console.error(`FastAPI GET proxy error (${path}):`, error.message);
        res.status(502).json({ error: 'Voice service unavailable' });
    }
}

// ── Serve menu directly from MongoDB (live prices + approved combos) ──────────
export const getMenuFromDB = async (req, res) => {
    try {
        const items = await MenuItem.find({}).lean();
        const menu = items.map(item => ({
            sku_id: item.sku_id || item._id.toString(),
            item_name: item.item_name,
            category: item.category,
            price: item.selling_price,
            selling_price: item.selling_price,
            food_cost: item.food_cost || 0,
            isCombo: item.isCombo || false,
            is_price_updated: item.is_price_updated || false,
            original_price: item.original_price,
            combo_items: item.combo_items || [],
        }));
        res.json({ menu, total_items: menu.length });
    } catch (error) {
        console.error('Menu DB fetch error:', error.message);
        // Fallback to FastAPI if DB fails
        await proxyGetToFastAPI('/api/v1/menu', res);
    }
};

export const proxyVoiceParse = async (req, res) => {
    await proxyToFastAPI('/api/v1/voice/parse', req.body, res);
};

export const proxyVoiceOrder = async (req, res) => {
    await proxyToFastAPI('/api/v1/voice/order', req.body, res);
};

export const proxyAcceptUpsell = async (req, res) => {
    await proxyToFastAPI('/api/v1/voice/accept-upsell', req.body, res);
};

export const proxyAnalyticsSummary = async (req, res) => {
    await proxyGetToFastAPI('/api/v1/analytics/summary', res);
};
