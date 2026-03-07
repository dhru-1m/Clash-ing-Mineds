import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from './config/db.js';

// Module 1 routes (Revenue Intelligence)
import authRoutes from './routes/auth.routes.js';
import uploadRoutes from './routes/upload.routes.js';
import analysisRoutes from './routes/analysis.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';

// Module 2 routes (Voice Ordering) + Shared routes
import comboRoutes from './routes/combo.routes.js';
import voiceRoutes from './routes/voice.routes.js';
import orderRoutes from './routes/order.routes.js';

// Load .env from parent directory (shared config)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();
const PORT = process.env.PORT || 5000;

// ── Shared Middleware ─────────────────────────────────────────────────────────
app.use(cors({
    origin: ['http://localhost:5173', 'http://localhost:3000'],
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ── Module 1 Routes (Revenue Intelligence) ────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/dashboard', dashboardRoutes);

// ── Shared Routes ─────────────────────────────────────────────────────────────
app.use('/api/combos', comboRoutes);

// ── Module 2 Routes (Voice Ordering) ──────────────────────────────────────────
app.use('/api/voice', voiceRoutes);
app.use('/api/orders', orderRoutes);

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        services: {
            express: 'running',
            fastapi_analytics: process.env.FASTAPI_MODULE1_URL || 'http://localhost:8001',
            fastapi_voice: process.env.FASTAPI_MODULE2_URL || 'http://localhost:8002'
        }
    });
});

// ── Error handler ─────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

// ── Start server ──────────────────────────────────────────────────────────────
const start = async () => {
    await connectDB();
    app.listen(PORT, () => {
        console.log(`🚀 PetpoojaPulse Unified Server running on port ${PORT}`);
        console.log(`   📊 Module 1 (Revenue Intelligence): /api/auth, /api/upload, /api/analysis, /api/dashboard`);
        console.log(`   🎙  Module 2 (Voice Ordering):      /api/voice, /api/orders`);
        console.log(`   🤝 Shared:                          /api/combos, /api/health`);
    });
};

start();

// trigger restart 2
