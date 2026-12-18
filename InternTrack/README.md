# InternTrack — Intelligent Internship Management, Resume Intelligence & Career Analytics Platform

> Full documentation, Mermaid architecture diagrams, database schemas, API contracts, algorithm formulas, automated test results, security audit notes, and screenshot guidelines are maintained in the repository root [../README.md](../README.md).

## Quick Start (Local Single-User Workspace)

InternTrack is a **local, single-user** MERN application (`HOST=127.0.0.1`, no authentication or JWT). Do not deploy publicly without adding authentication and multi-user access control.

### 1. Backend (`InternTrack/backend`)
```bash
cd InternTrack/backend
cp .env.example .env   # Add your local MongoDB Atlas / MongoDB connection string
npm install
npm start              # Runs on http://127.0.0.1:5000
```

### 2. Frontend (`InternTrack/frontend`)
```bash
cd InternTrack/frontend
cp .env.example .env   # Optional; defaults to http://localhost:5000
npm install
npm run dev            # Runs on http://localhost:5173
```

## Running Verification Checks
- **Backend syntax & test suite (`54/54` passing across `14` suites):** `cd InternTrack/backend && npm test`
- **Frontend lint (`0` warnings/errors via Oxlint):** `cd InternTrack/frontend && npm run lint`
- **Frontend production build (`52` modules via Vite):** `cd InternTrack/frontend && npm run build`
- **Frontend unit tests (`8/8` passing across `3` suites):** `cd InternTrack/frontend && node --test tests/dateUtils.test.js tests/apiClient.test.js tests/pipelineUtils.test.js`

See [../README.md](../README.md) and [CODE0_LOG.md](CODE0_LOG.md) for detailed architecture, verification logs, and AI attribution.
