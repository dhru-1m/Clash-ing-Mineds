# PetpoojaPulse — Revenue Intelligence Platform

Revenue Intelligence Platform for Indian restaurants. Upload PoS CSV data, run 6-stage analysis, and surface actionable insights through a premium dark-mode dashboard.

**Stack:** MongoDB · Express · React · Node.js  
**Auth:** JWT (Access + Refresh Token)  
**Analysis:** Margin → Popularity → Classification → Combos (Apriori) → Price Optimizer → Report  

## Quick Start

```bash
# 1. Start MongoDB (must be running on localhost:27017)

# 2. Server
cd petpooja-pulse/server
npm install
npm run dev

# 3. Client (separate terminal)
cd petpooja-pulse/client
npm install
npm run dev
```

Open `http://localhost:5173` → Sign up → Upload CSVs from `Module 1/datasets/` → View dashboard.

## API Endpoints

| Route | Method | Description |
|-------|--------|-------------|
| `/api/auth/register` | POST | Register + create restaurant |
| `/api/auth/login` | POST | Login → JWT tokens |
| `/api/auth/refresh` | POST | Refresh access token |
| `/api/auth/logout` | POST | Logout |
| `/api/upload/csv` | POST | Upload menu + sales CSV → run analysis |
| `/api/analysis/latest` | GET | Latest report |
| `/api/analysis/history` | GET | All reports |
| `/api/analysis/upsell-rules` | GET | Module 2 integration |
| `/api/dashboard/*` | GET | overview, quadrant, combos, pricing, categories, heatmap |

## Module 2 Integration

`GET /api/analysis/upsell-rules` returns hidden gems and combo rules for the Voice Ordering Copilot.

---

*Built for Petpooja Hackathon Track — PetpoojaPulse v1.0*
