/**
 * Voice controller — proxies requests to FastAPI Module 2 (port 8002).
 * The React frontend never calls Python directly; Express acts as the gateway.
 */

const FASTAPI_URL = process.env.FASTAPI_MODULE2_URL || 'http://localhost:8002';

async function proxyToFastAPI(path, body, res) {
    try {
        const response = await fetch(`${FASTAPI_URL}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        const data = await response.json();

        if (!response.ok) {
            return res.status(response.status).json(data);
        }

        res.json(data);
    } catch (error) {
        console.error(`FastAPI proxy error (${path}):`, error.message);
        res.status(502).json({
            error: 'Voice service unavailable',
            detail: `Could not reach FastAPI at ${FASTAPI_URL}. Is the voice service running on port 8002?`
        });
    }
}

export const proxyVoiceParse = async (req, res) => {
    await proxyToFastAPI('/api/v1/voice/parse', req.body, res);
};

export const proxyVoiceOrder = async (req, res) => {
    await proxyToFastAPI('/api/v1/voice/order', req.body, res);
};

export const proxyAcceptUpsell = async (req, res) => {
    await proxyToFastAPI('/api/v1/voice/accept-upsell', req.body, res);
};
