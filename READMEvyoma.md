# 🛰️ Vyoma Space SSA — Mission Control Platform

> **Enterprise-Grade Space Situational Awareness & Orbital Mission Intelligence System**

Vyoma is a full-stack platform for tracking **34,500+ space objects**, managing rocket fleets, detecting orbital collisions in real-time, and planning safe launch windows — powered by **SGP4 propagation**, **Monte Carlo probability**, **PPO Reinforcement Learning**, and **Physics-Informed Neural Networks (PINN)**.

---

## 🧩 What Problem Does This Solve?

Space is getting crowded. With **34,000+ tracked objects** in orbit (satellites, rocket bodies, debris), the risk of catastrophic collisions is rising every year. A single collision can generate **thousands of new debris fragments**, triggering a chain reaction known as **Kessler Syndrome**.

**Vyoma solves this by providing:**

| Problem | Vyoma's Solution |
|---------|-----------------|
| No visibility into orbital crowding | Real-time tracking of 34,500+ objects from CelesTrak TLE data |
| Can't predict collisions early enough | SGP4 orbit propagation + Monte Carlo probability (10,000 samples) |
| Manual collision avoidance is slow | PPO Reinforcement Learning agent computes optimal delta-v maneuvers |
| Unknown debris with no TLE data | PINN (Physics-Informed Neural Network) predicts trajectories |
| No safe launch window planning | Risk-field analysis + altitude-binned launch window optimization |
| Scattered tools, no unified view | Single dashboard with 3D orbit viewer, fleet management, and alerts |
| Single-user tools | Multi-tenant platform with org isolation, RBAC, and JWT auth |

---

## 📸 Key Features

### 🌍 3D Orbit Viewer (Three.js)
- Interactive Earth with atmosphere, glow, and star panorama
- Real-time rocket models with orbit prediction lines
- Up to **900 satellites** and **800 debris objects** as instanced meshes
- Asteroid `.glb` model loaded for debris visualization
- Danger zone spheres with pulsing animations
- Raycasting hover/click on individual objects
- Camera presets (reset / top-down / side view)

### 🚀 Fleet Management & 15-Step Launch Pipeline
- Register rockets, track status (IDLE → ACTIVE → FAILED)
- Fleet health scoring (readiness × 40 + fuel × 30 + active ratio × 30)
- **Full launch pipeline with 15 automated steps:**
  1. Activate rocket
  2. Create mission
  3. Ingest TLE from CelesTrak
  4. SGP4 orbit propagation
  5. ML trajectory correction (XGBoost/RandomForest)
  6. Collision detection scan
  7. Monte Carlo collision probability
  8. PINN unknown debris prediction
  9. PPO RL avoidance maneuver
  10. CDM (Conjunction Data Message) generation
  11. Risk field mapping
  12. Launch window optimization
  13. Digital twin simulation
  14. Alert escalation
  15. Telemetry feed injection

### 🧠 AI / ML Intelligence
- **PPO RL Agent** — Trained collision avoidance (stable-baselines3, custom Gymnasium env)
- **RandomForest** — SGP4 trajectory correction (50-tree ensemble)
- **PINN** — Keplerian orbit prediction for unknown debris with uncertainty estimation
- **Monte Carlo** — 5,000-sample collision probability with 95% confidence intervals

### 📊 Dashboard & Analytics
- Live KPIs: objects tracked, fleet rockets, CDM alerts, mission success rate
- Hand-drawn Canvas 2D charts (collision trends, fuel consumption)
- Telemetry status table with real-time polling (30s interval)
- Launch windows, replay timeline, alert feed

### 🛰️ Rocket Digital Twin
- Live telemetry gauges (altitude, velocity, fuel, route deviation)
- Keplerian XYZ coordinate computation
- Collision risk panel with confidence intervals
- PPO-powered maneuver recommendations (Δv X/Y/Z, fuel cost)
- **"What If" simulator** — test altitude changes and see risk before/after

### ⚡ Real-Time Alerts (WebSocket)
- Live CDM alert feed via WebSocket (`ws://localhost:8000/api/v1/ws/alerts`)
- Severity filtering (LOW / MEDIUM / HIGH / CRITICAL)
- Miss distance, collision probability, fuel cost per alert
- Fallback to 30s polling if WebSocket disconnects

### 🔐 Multi-Tenant Auth
- JWT authentication (HS256, 24h expiry)
- Organization-scoped data isolation
- Role-based access control (user / admin)
- Auto-org creation on signup

### 📡 Space Situational Awareness (SSA)
- Full object catalog with search
- Risk field generation (altitude-binned density scoring)
- Named debris shell zones (LEO-Low, Starlink Belt, Sun-Sync, etc.)
- Admin analytics: cross-org fleet comparison, risk heatmaps, safe windows

---

## 🏗️ Architecture

```
┌────────────────────────────────────────────────────────────┐
│                    FRONTEND (Vanilla JS)                    │
│  Express.js :5500 │ Three.js 3D │ Canvas Charts │ WebSocket│
├────────────────────────────────────────────────────────────┤
│                        REST API                            │
├────────────────────────────────────────────────────────────┤
│                  BACKEND (FastAPI + Python)                 │
│  ┌──────────────┐ ┌──────────────┐ ┌────────────────────┐ │
│  │  SSA Pipeline │ │  AI/ML Layer │ │  Operational       │ │
│  │  • SGP4       │ │  • PPO RL    │ │  • Fleet Mgmt     │ │
│  │  • Monte Carlo│ │  • RF Correct│ │  • Telemetry      │ │
│  │  • Collision  │ │  • PINN      │ │  • Missions       │ │
│  │  • Risk Fields│ │  • Gymnasium │ │  • Alerts          │ │
│  └──────────────┘ └──────────────┘ └────────────────────┘ │
├────────────────────────────────────────────────────────────┤
│  SQLAlchemy ORM │ 17 Tables │ Multi-tenant org isolation   │
├────────────────────────────────────────────────────────────┤
│              PostgreSQL (space_ssa database)                │
└────────────────────────────────────────────────────────────┘

Background Schedulers (APScheduler):
  • Every 10s  → evolve_all_rockets() telemetry
  • Every 4h   → poll_live_tle() from CelesTrak
  • On startup → warmup PPO model
```

---

## 🚀 Quick Start — How to Run

### Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Python | 3.10+ | [python.org](https://www.python.org/downloads/) |
| Node.js | 18+ | [nodejs.org](https://nodejs.org/) |
| PostgreSQL | 14+ | `brew install postgresql` (macOS) |
| Git | any | `brew install git` |

---

### Step 1: Clone the Repository

```bash
git clone <your-repo-url>
cd V_1
```

### Step 2: Set Up PostgreSQL Database

```bash
# Start PostgreSQL (macOS)
brew services start postgresql

# Create the database
createdb space_ssa

# Verify it exists
psql -l | grep space_ssa
```

### Step 3: Set Up the Backend

```bash
# Navigate to backend
cd backend

# Create Python virtual environment
python3 -m venv venv

# Activate the virtual environment
source venv/bin/activate        # macOS/Linux
# venv\Scripts\activate         # Windows

# Install all Python dependencies
pip install -r requirements.txt

# Configure environment 
cat .env
```

### Step 4: Start the Backend Server

```bash
# From backend/ directory, with venv activated
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The backend will:
- ✅ Create all 17 database tables automatically on startup
- ✅ Start background TLE polling from CelesTrak
- ✅ Warm up the PPO avoidance model
- ✅ Begin telemetry evolution every 10 seconds

**Backend is live at:** `http://localhost:8000`
**API docs (Swagger):** `http://localhost:8000/docs`

### Step 5: Seed the Database (Optional but Recommended)

```bash
# From backend/ directory, with venv activated

# Option 1: Basic seed (3 orgs, 3 users, 10 rockets, 10 missions)
python -m app.seed

# Option 2: Advanced data generator (18 rockets, collision events, CDMs)
python data_generator.py
```

**Default seeded accounts:**

| Email | Password | Org | Role |
|-------|----------|-----|------|
| `mission@isro.gov.in` | `isro1234` | ISRO | admin |
| `ops@vyoma.space` | `vyoma1234` | Vyoma Aerospace | admin |
| `pilot@starfleet.io` | `star1234` | StarFleet Labs | user |

### Step 6: Set Up the Frontend

```bash
# Open a new terminal
cd frontend

# Install Node.js dependencies
npm install

# Start the frontend server
npm run dev
```

**Frontend is live at:** `http://localhost:5500`

### Step 7: Open in Browser

```
http://localhost:5500
```

- Click **"Enter Mission Control"** on the landing page
- Login with a seeded account or sign up
- You're in! 🚀

---

## 📋 All Commands Reference

```bash
# ─── DATABASE ───────────────────────────────────
createdb space_ssa                              # Create PostgreSQL database
dropdb space_ssa                                # Delete database (careful!)
psql space_ssa                                  # Connect to database shell

# ─── BACKEND ────────────────────────────────────
cd backend
python3 -m venv venv                            # Create virtual environment
source venv/bin/activate                        # Activate venv (macOS/Linux)
pip install -r requirements.txt                 # Install Python dependencies
pip freeze > requirements.txt                   # Update requirements file

uvicorn app.main:app --reload --port 8000       # Start backend (dev mode)
uvicorn app.main:app --port 8000                # Start backend (production)

python -m app.seed                              # Seed database (basic)
python data_generator.py                        # Seed database (advanced)

python -m pytest tests/ -v                      # Run backend tests

# ─── FRONTEND ───────────────────────────────────
cd frontend
npm install                                     # Install Node dependencies
npm run dev                                     # Start frontend server
npm start                                       # Same as npm run dev

# ─── BOTH TOGETHER (two terminals) ─────────────
# Terminal 1:
cd backend && source venv/bin/activate && uvicorn app.main:app --reload --port 8000

# Terminal 2:
cd frontend && npm run dev
```

---

## 🔌 Complete API Reference (48 Endpoints + 2 WebSockets)

All endpoints are prefixed with `/api/v1`. Most require `Authorization: Bearer <token>` header.

### 🔐 Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/auth/signup` | Register user + auto-create org. Body: `{email, password, name?, org_name?}` |
| `POST` | `/auth/login` | Login. Body: `{email, password}` → Returns JWT token |
| `GET` | `/auth/me` | Get current user profile from JWT |

### 📊 Dashboard

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/dashboard/stats` | Main KPIs — rockets, missions, success rate, CDM alerts, debris risk |
| `GET` | `/dashboard/collision-trend` | Collision probability trend data (line chart). `?limit=30` |
| `GET` | `/dashboard/fuel-chart` | Fuel history grouped by rocket (bar chart). `?limit=50` |
| `GET` | `/dashboard/alerts` | Recent CDM alerts with rocket names. `?limit=20` |
| `GET` | `/dashboard/telemetry-status` | Live telemetry for all active rockets |
| `GET` | `/dashboard/launch-windows` | Upcoming launch windows per rocket |
| `GET` | `/dashboard/replay-timeline` | Historical object tracking counts. `?limit=100` |

### 🚀 Fleet Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/fleet` | List all rockets + fleet health score |
| `GET` | `/fleet/health` | Fleet health score (readiness, fuel, active ratio) |
| `GET` | `/fleet/{rocket_id}` | Single rocket details |
| `POST` | `/fleet/register` | Register new rocket. Body: `{rocket_id, name, target_altitude_km?}` |
| `PATCH` | `/fleet/{rocket_id}/status` | Update rocket status/properties |

### 🛰️ Rocket Digital Twin

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/rocket/{id}/live` | Live telemetry snapshot (polled every 10s) |
| `GET` | `/rocket/{id}/history` | Telemetry history. `?limit=100` |
| `GET` | `/rocket/{id}/collision` | Collision probability + confidence + miss distance |
| `GET` | `/rocket/{id}/debris` | Stage separation debris events |
| `GET` | `/rocket/{id}/maneuver` | PPO RL avoidance maneuver recommendation |
| `POST` | `/rocket/{id}/whatif` | "What If" simulation. Body: `{target_altitude_km?}` |

### 📋 Missions

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/missions` | List missions (org-scoped). `?limit=50&offset=0` |
| `POST` | `/missions` | Create mission. Body: `{mission_name, rocket_id, status?}` |
| `PATCH` | `/missions/{id}` | Update mission status/score |
| `DELETE` | `/missions/{id}` | Delete mission |

### 🛡️ SSA Pipeline — Orbital Mechanics

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/tle/ingest` | Ingest TLE data from CelesTrak (~14,200 objects) |
| `GET` | `/tle/latest` | Get latest TLE snapshot |
| `POST` | `/propagate/{tle_id}` | SGP4 orbit propagation (60 min ahead) |
| `POST` | `/trajectory/correct/{tle_id}` | ML trajectory correction (RandomForest) |
| `POST` | `/collision/check` | Collision detection. `?tle_a=X&tle_b=Y` |
| `POST` | `/collision/probability/{event_id}` | Monte Carlo probability (5,000 samples, 95% CI) |
| `POST` | `/cdm/generate/{event_id}` | Generate Conjunction Data Message |
| `POST` | `/risk-fields/build` | Build altitude-binned debris risk fields |
| `GET` | `/risk-fields` | Get computed risk fields |
| `GET` | `/launch-window/optimize` | Optimize launch windows. `?target_altitude_km=X` |

### 🧠 AI / ML

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/unknown/predict` | PINN debris prediction. Body: `{x, y, z, vx, vy, vz}` |
| `POST` | `/avoidance/ppo` | PPO RL avoidance maneuver (delta-v + fuel cost) |

### 📡 Telemetry

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/telemetry/ingest` | Ingest telemetry reading (computes failure probability) |
| `POST` | `/telemetry/evolve/{rocket_id}` | Evolve rocket telemetry one simulation step |

### 🎮 Simulation

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/simulate/launch/{mission_id}` | Digital twin launch simulation (risk before/after) |
| `POST` | `/simulate/whatif/{mission_id}` | What-if orbit shift simulation |

### ⚡ Alerts

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/alerts` | Get CDM alerts with severity. `?limit=20` |
| `POST` | `/alerts/escalate` | Escalate alert. `?miss_distance_km=X&severity=Y` |

### 🔍 Space Objects

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/objects` | List tracked objects. `?limit=100&offset=0` |
| `GET` | `/objects/search` | Search objects by name. `?name=ISS` |

### 🏢 Organization & Admin

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/org` | Get org details + member list |
| `PATCH` | `/org` | Update org name |
| `PATCH` | `/admin/users/{id}/role` | Change user role (admin only) |
| `GET` | `/admin/stats` | Platform-wide stats |
| `GET` | `/admin/mission-trends` | Mission status trends by period |
| `GET` | `/admin/fleet-comparison` | Cross-org fleet comparison |
| `GET` | `/admin/risk-heatmap` | Risk heatmap by altitude band |
| `GET` | `/admin/debris-zones` | Named debris shell zones |
| `GET` | `/admin/safe-windows` | Safe launch windows across altitudes |

### 🔄 Replay & Health

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/replay/latest` | Latest tracking snapshot |
| `GET` | `/replay/history` | Tracking history. `?limit=100` |
| `GET` | `/` | Health check → `{status, service, version}` |

### 📡 WebSocket Endpoints

| Path | Description | Auth |
|------|-------------|------|
| `ws://localhost:8000/api/v1/live/tracking` | Live object tracking updates (every 2s) | Optional `?token=` |
| `ws://localhost:8000/api/v1/alerts/live` | Live CDM alert feed (every 5s) | Optional `?token=` |

---

## 🗄️ Database Schema (17 Tables)

```
organizations ──┬── users
                ├── rockets ──── rocket_telemetry
                └── missions ─┘

tle_snapshots ──── propagated_states
                   corrected_states

collision_events ──┬── collision_probabilities
                   ├── cdm_messages
                   └── simulation_runs

unknown_debris_predictions
live_tracking_snapshots
debris_risk_fields
launch_requests
synthetic_events
```

---

## 🎨 3D Assets

| File | Location | Usage |
|------|----------|-------|
| `Earth.fbx` | `earth/source/` | Earth 3D model source file |
| `1_earth_8k.jpg` | `earth/textures/` | 8K Earth texture (18MB) |
| `SkyPano_Milkyway.fbx` | `sky-pano-milkyway/source/` | Milky Way panorama source |
| `Milkyway_BG.jpg` | `sky-pano-milkyway/textures/` | Milky Way background texture |
| `asteroid.glb` | `frontend/assets/` | Asteroid/debris 3D model (used in orbit viewer) |
| `earth.png` | `frontend/assets/` | Earth texture fallback |
| `1999 RQ36 asteroid.glb` | Root | Bennu asteroid model |

---

## 🗂️ Project Structure

```
V_1/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI app + startup + schedulers
│   │   ├── seed.py                 # Database seeder
│   │   ├── api/                    # 23 route files (all endpoints)
│   │   ├── core/                   # Config, DB, auth, dependencies
│   │   ├── models/                 # 17 SQLAlchemy ORM models
│   │   ├── repositories/          # 10 data access layer files
│   │   ├── schemas/               # 9 Pydantic request/response schemas
│   │   ├── services/              # 26 business logic services
│   │   ├── utils/                 # Parsers, time utils, validators
│   │   └── websocket/             # WebSocket handlers
│   ├── tests/                     # Pytest test suite
│   ├── data_generator.py          # Advanced data seeder
│   ├── ppo_avoidance.zip          # Pre-trained PPO RL model
│   ├── requirements.txt           # Python dependencies
│   └── .env                       # Environment configuration
│
├── frontend/
│   ├── index.html                 # Landing page (hero + features)
│   ├── login.html                 # Auth (login/signup tabs)
│   ├── dashboard.html             # Main mission control dashboard
│   ├── fleet.html                 # Fleet management + launch pipeline
│   ├── rocket.html                # Rocket digital twin
│   ├── orbit-viewer.html          # 3D Earth orbit visualization
│   ├── ssa.html                   # Space Situational Awareness
│   ├── intelligence.html          # Combat intelligence dashboard
│   ├── admin.html                 # Admin analytics
│   ├── missions.html              # Mission CRUD
│   ├── alerts.html                # Real-time CDM alerts (WebSocket)
│   ├── settings.html              # Org & user settings
│   ├── js/                        # 17 JavaScript modules
│   ├── css/                       # 3 stylesheets (glassmorphic dark theme)
│   ├── assets/                    # 3D models + textures
│   ├── server.js                  # Express.js static server
│   └── package.json               # Node.js dependencies
│
├── earth/                         # Earth 3D model + 8K texture
├── sky-pano-milkyway/             # Milky Way panorama + texture
├── 1999 RQ36 asteroid.glb         # Bennu asteroid 3D model
├── .gitignore                     # Git ignore rules
└── README.md                      # This file
```

---

## 🧪 Running Tests

```bash
cd backend
source venv/bin/activate
python -m pytest tests/ -v
```

Tests cover:
- TLE fetching and parsing
- CDM route responses
- Launch input validation

---

## ⚙️ Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgresql://dushyant@localhost:5432/space_ssa` | PostgreSQL connection |
| `JWT_SECRET_KEY` | `vyoma_orbital_secret_key_change_in_production` | JWT signing secret |
| `JWT_ALGORITHM` | `HS256` | JWT algorithm |
| `JWT_EXPIRE_HOURS` | `24` | Token expiry |
| `CORS_ORIGINS` | `localhost:3000,5173,5500` | Allowed CORS origins |
| `TLE_SOURCE_URL` | CelesTrak active satellites | TLE data source |
| `APP_NAME` | `Vyoma Space SSA` | Application name |
| `APP_VERSION` | `2.0.0` | Application version |

---

## 🔧 Troubleshooting

| Issue | Fix |
|-------|-----|
| `psycopg2` install fails | `brew install postgresql` then retry |
| Database connection refused | `brew services start postgresql` |
| `space_ssa` database not found | `createdb space_ssa` |
| Port 8000 already in use | `lsof -i :8000` then `kill <PID>` |
| Port 5500 already in use | `lsof -i :5500` then `kill <PID>` |
| TLE fetch timeout | Backend uses cached data + fallback mock data |
| PPO model not loading | Ensure `ppo_avoidance.zip` exists in `backend/` |
| 3D viewer blank | Check browser supports WebGL, try Chrome/Edge |
| WebSocket disconnects | Alerts page auto-falls back to 30s polling |

---

## 📄 License

Internal project — Vyoma Aerospace

---

**Built with brain for safer skies and cleaner orbits.**
