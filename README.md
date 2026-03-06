# 🍽️ PetpoojaPulse — AI-Powered Revenue Intelligence & Voice Ordering Platform

A full-stack restaurant management system combining **Revenue Intelligence Analytics** with an **AI Voice Ordering Copilot**. Built for the Petpooja Hackathon Track.

> **Restaurant:** Spice Route Kitchen — A pure vegetarian North Indian restaurant in Surat, Gujarat  
> **Data:** 44 real menu items • 3,000 real PoS orders (Jan–Mar 2024)

---

## 🏗️ Architecture

```
Clash-ing-Mineds/
├── .env                    ← Shared environment config (all services read from here)
├── data/
│   ├── menu.csv            ← 44 real menu items
│   └── sales.csv           ← ~6,600 line items, 3,000 orders
├── backend/                ← Unified Node.js Express API (port 5000)
│   └── src/
│       ├── app.js          ← Entry point
│       ├── config/         ← DB connection
│       ├── controllers/    ← Auth, upload, dashboard, voice, orders
│       ├── models/         ← Mongoose schemas
│       ├── routes/         ← API routes
│       └── services/       ← Business logic
├── frontend/               ← React + Vite dashboard (port 5173)
│   └── src/
│       ├── App.jsx         ← Main app
│       ├── components/     ← UI components
│       ├── pages/          ← Route pages
│       └── services/       ← API service layer
├── python/
│   ├── module1/            ← FastAPI Analytics Engine (port 8001)
│   │   ├── main.py         ← Menu classification, combo mining, pricing
│   │   ├── ingest.py       ← Data loading & enrichment
│   │   └── revenue_engine.py ← Apriori, quadrant classification
│   └── module2/            ← FastAPI Voice Intent Parser (port 8002)
│       ├── main.py         ← Voice order API endpoints
│       ├── copilot.py      ← NLU parsing, upsell logic
│       └── mic_order.py    ← Microphone-based ordering
├── Module 1/               ← Standalone Revenue Intelligence (reference)
│   ├── server/             ← Express server
│   └── client/             ← React client
└── Module 2/               ← Standalone AI Copilot (reference)
    ├── src/                ← Pipeline, engine, voice, API, dashboard
    └── tests/              ← Pytest test suite
```

### Service Architecture

```
┌─────────────────────────────┐     ┌──────────────────────────┐
│  Frontend (React + Vite)    │     │    Python Module 1       │
│  Port: 5173                 │────▶│    FastAPI Analytics     │
│  Dashboard, Charts, Auth    │     │    Port: 8001            │
└────────────┬────────────────┘     └──────────────────────────┘
             │ /api proxy                        ▲
             ▼                                   │
┌─────────────────────────────┐                  │
│  Backend (Express + Node)   │──────────────────┘
│  Port: 5000                 │
│  Auth, Upload, Dashboard,   │──────────────────┐
│  Voice, Orders, Combos      │                  │
└─────────────────────────────┘                  ▼
                                    ┌──────────────────────────┐
                                    │    Python Module 2       │
                                    │    FastAPI Voice Parser  │
                                    │    Port: 8002            │
                                    └──────────────────────────┘
             All services share → MongoDB (localhost:27017)
```

---

## 📋 Prerequisites

Make sure you have these installed before running the project:

| Tool        | Version  | Download Link                                         |
|-------------|----------|-------------------------------------------------------|
| **Node.js** | ≥ 18.x   | https://nodejs.org/                                   |
| **Python**  | ≥ 3.10   | https://www.python.org/downloads/                     |
| **MongoDB** | ≥ 6.x    | https://www.mongodb.com/try/download/community        |
| **Git**     | Any      | https://git-scm.com/downloads                        |

> **Optional:** An [OpenAI API Key](https://platform.openai.com/api-keys) for real Whisper STT & GPT-based NLU. Without it, the voice copilot runs in text/mock mode.

---

## 🚀 Quick Start (Step by Step)

### Step 1: Clone the Repository

```bash
git clone <repo-url>
cd Clash-ing-Mineds
```

### Step 2: Set Up Environment Variables

The `.env` file is at the **project root** (all services read from this single file).

```bash
# Copy the example template
copy .env.example .env

# Edit .env and update as needed:
# - MONGO_URI (default: mongodb://localhost:27017/petpooja_db)
# - JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (change to strong secrets!)
# - OPENAI_API_KEY (uncomment and add your key for voice features)
```

> **⚠️ Important:** The variable must be `MONGO_URI` (not `MONGODB_URI`). This is what the code expects.

### Step 3: Start MongoDB

Make sure MongoDB is running on `localhost:27017`.

```bash
# If installed as a service (Windows):
net start MongoDB

# Or start manually:
mongod --dbpath "C:\data\db"

# Or if using MongoDB Compass, just open it — it auto-starts mongod
```

### Step 4: Install & Start the Node.js Backend (Port 5000)

```bash
cd backend
npm install
npm run dev
```

You should see:
```
🚀 PetpoojaPulse Unified Server running on port 5000
   📊 Module 1 (Revenue Intelligence): /api/auth, /api/upload, /api/analysis, /api/dashboard
   🎙  Module 2 (Voice Ordering):      /api/voice, /api/orders
   🤝 Shared:                          /api/combos, /api/health
```

### Step 5: Install & Start the React Frontend (Port 5173)

Open a **new terminal**:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

### Step 6: Set Up Python Virtual Environment

Open a **new terminal**:

```bash
# Create virtual environment (from project root)
python -m venv venv

# Activate it (Windows)
venv\Scripts\activate

# Install dependencies for both Python modules
pip install -r python/module1/requirements.txt
pip install -r python/module2/requirements.txt
```

### Step 7: Start the Python Analytics Engine (Port 8001)

```bash
# With venv activated
cd python/module1
python main.py
```

You should see:
```
🚀 Analytics Engine starting...
   📦 MongoDB: mongodb://localhost:27017/petpooja_db
   ✅ 44 menu items loaded from CSV
   ✅ 3000 historical orders loaded
✨ Analytics Engine ready on port 8001
```

### Step 8: Start the Python Voice Parser (Port 8002)

Open another **new terminal** (activate venv first):

```bash
venv\Scripts\activate
cd python/module2
python main.py
```

You should see:
```
🎙 Voice Intent Parser starting...
   ✅ 44 menu items loaded
   ✅ Upsell queue items loaded
✨ Voice Intent Parser ready on port 8002
```

---

## 📦 Dependencies Summary

### Node.js Backend (`backend/`)

```
npm install
```

| Package               | Purpose                                |
|-----------------------|----------------------------------------|
| `express`             | Web framework                          |
| `mongoose`            | MongoDB ODM                            |
| `cors`                | Cross-origin requests                  |
| `dotenv`              | Environment variable loading           |
| `bcryptjs`            | Password hashing                       |
| `jsonwebtoken`        | JWT authentication                     |
| `cookie-parser`       | Cookie handling                        |
| `csv-parser`          | CSV file parsing                       |
| `multer`              | File upload handling                   |
| `simple-statistics`   | Statistical computations               |

### React Frontend (`frontend/`)

```
npm install
```

| Package               | Purpose                                |
|-----------------------|----------------------------------------|
| `react` + `react-dom` | UI framework                          |
| `react-router-dom`    | Client-side routing                   |
| `axios`               | HTTP client                            |
| `recharts`            | Charts and data visualization          |
| `lucide-react`        | Icons                                  |
| `tailwindcss`         | CSS framework (v4)                     |
| `vite`                | Build tool and dev server              |

### Python Modules (`python/module1/` and `python/module2/`)

```
pip install -r python/module1/requirements.txt
pip install -r python/module2/requirements.txt
```

| Package              | Purpose                                |
|----------------------|----------------------------------------|
| `fastapi`            | Python web framework                   |
| `uvicorn`            | ASGI server                            |
| `pandas` + `numpy`   | Data processing                       |
| `mlxtend`            | Apriori association rule mining        |
| `pymongo`            | MongoDB driver                         |
| `python-dotenv`      | Environment variable loading           |
| `rapidfuzz`          | Fuzzy string matching (Menu NLU)       |
| `langdetect`         | Language detection (EN/HI/Hinglish)    |
| `pydantic`           | Data validation                        |
| `python-multipart`   | Multipart form data                    |

---

## 🌐 API Endpoints

### Express Backend (Port 5000)

| Route                        | Method | Description                          |
|------------------------------|--------|--------------------------------------|
| `/api/health`                | GET    | Health check                         |
| `/api/auth/register`         | POST   | Register + create restaurant         |
| `/api/auth/login`            | POST   | Login → JWT tokens                   |
| `/api/auth/refresh`          | POST   | Refresh access token                 |
| `/api/auth/logout`           | POST   | Logout                               |
| `/api/upload/csv`            | POST   | Upload menu + sales CSV → run analysis |
| `/api/analysis/latest`       | GET    | Latest analysis report               |
| `/api/analysis/history`      | GET    | All analysis reports                 |
| `/api/dashboard/*`           | GET    | Dashboard data endpoints             |
| `/api/voice/*`               | POST   | Voice ordering proxy to Python       |
| `/api/orders/*`              | GET/POST | Order management                  |
| `/api/combos`                | GET    | Combo recommendations                |

### FastAPI Analytics Engine (Port 8001)

| Route                     | Method | Description                          |
|---------------------------|--------|--------------------------------------|
| `/health`                 | GET    | Health check                         |
| `/run-analytics`          | POST   | Run full analytics pipeline          |
| `/menu-classification`    | GET    | Items with quadrant labels           |
| `/combos`                 | GET    | Combo recommendations                |
| `/upsell-queue`           | GET    | Ranked upsell priority queue         |
| `/price-recommendations`  | GET    | Price strategy recommendations       |
| `/analytics/summary`      | GET    | Analytics summary                    |
| `/docs`                   | GET    | Swagger API documentation            |

### FastAPI Voice Parser (Port 8002)

| Route                            | Method | Description                    |
|----------------------------------|--------|--------------------------------|
| `/health`                        | GET    | Health check                   |
| `/api/v1/voice/parse`            | POST   | NLU-only parse (transcript → items) |
| `/api/v1/voice/order`            | POST   | Full pipeline (transcript → KOT) |
| `/api/v1/voice/accept-upsell`    | POST   | Accept/decline upsell          |
| `/api/v1/menu`                   | GET    | Full enriched menu             |
| `/api/v1/analytics/summary`      | GET    | Live session analytics         |
| `/docs`                          | GET    | Swagger API documentation      |

---

## 🧪 Running Tests

```bash
# Python tests (from Module 2 directory)
cd "Module 2"
pytest tests/ -v
```

---

## ⚙️ Environment Variables Reference

| Variable                       | Required | Default                              | Used By            |
|--------------------------------|----------|--------------------------------------|--------------------|
| `MONGO_URI`                    | ✅       | `mongodb://localhost:27017/petpooja_db` | All services    |
| `PORT`                         | ❌       | `5000`                               | Backend            |
| `JWT_ACCESS_SECRET`            | ✅       | —                                    | Backend Auth       |
| `JWT_REFRESH_SECRET`           | ✅       | —                                    | Backend Auth       |
| `JWT_ACCESS_EXPIRY`            | ❌       | `15m`                                | Backend Auth       |
| `JWT_REFRESH_EXPIRY`           | ❌       | `7d`                                 | Backend Auth       |
| `FASTAPI_MODULE1_URL`          | ❌       | `http://localhost:8001`              | Backend            |
| `FASTAPI_MODULE2_URL`          | ❌       | `http://localhost:8002`              | Backend            |
| `OPENAI_API_KEY`               | ❌*      | —                                    | Python Module 2    |
| `WHISPER_MODEL`                | ❌       | `whisper-1`                          | Python Module 2    |
| `LLM_MODEL`                    | ❌       | `gpt-4o-mini`                        | Python Module 2    |
| `RESTAURANT_NAME`              | ❌       | `Spice Route Kitchen`               | Python Modules     |
| `UPSELL_MAX_PER_CALL`          | ❌       | `1`                                  | Python Module 2    |
| `UPSELL_SKIP_ABOVE_ORDER_VALUE`| ❌       | `500`                                | Python Module 2    |
| `MIN_COMBO_SUPPORT`            | ❌       | `0.003`                              | Python Module 1    |
| `MIN_COMBO_CONFIDENCE`         | ❌       | `0.07`                               | Python Module 1    |
| `MIN_COMBO_LIFT`               | ❌       | `1.2`                                | Python Module 1    |

> \* `OPENAI_API_KEY` is required only for real audio/voice features. Without it, the system runs in text/mock mode.

---

## 📝 Ports Summary

| Service                       | Port  | URL                          |
|-------------------------------|-------|------------------------------|
| React Frontend                | 5173  | http://localhost:5173        |
| Express Backend               | 5000  | http://localhost:5000        |
| FastAPI Analytics Engine      | 8001  | http://localhost:8001/docs   |
| FastAPI Voice Intent Parser   | 8002  | http://localhost:8002/docs   |
| MongoDB                       | 27017 | mongodb://localhost:27017    |

---

## 🔧 Troubleshooting

| Problem | Fix |
|---------|-----|
| `MongoDB connection error` | Make sure MongoDB is running: `net start MongoDB` or `mongod` |
| `MONGO_URI undefined` | Check `.env` is at project root and uses `MONGO_URI` (not `MONGODB_URI`) |
| `JWT_ACCESS_SECRET undefined` | Add secrets in `.env`: `JWT_ACCESS_SECRET=your_secret_here` |
| `CORS errors in browser` | Make sure backend is running on port 5000 |
| `Module not found (Python)` | Activate venv first: `venv\Scripts\activate` |
| `Port already in use` | Kill the process using that port or change it in `.env` |
| `OpenAI API errors` | Add your `OPENAI_API_KEY` in `.env` or use text/mock mode |

---

## 📄 License

Built for the Petpooja Hackathon Track — PetpoojaPulse v1.0

---

*Built with ❤️ by Team Clash-ing-Mineds*
