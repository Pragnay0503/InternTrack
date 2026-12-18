# InternTrack

InternTrack is a local, single-user MERN application for tracking internship applications, follow-ups, deadlines, and resume-to-job-description compatibility.

> **Important Security Notice:** InternTrack is designed as a **local, single-user application** and has **no authentication or authorization**. The Express backend binds to `127.0.0.1` (localhost) by default. Do **not** expose or deploy this application to public hosting without adding authentication and access control.

## Features
- **Dashboard & Analytics:** Status breakdown, platform response rates, weekly activity, follow-up recommendations, and deadline alerts.
- **Applications CRUD:** Add, edit, search, filter, delete, and CSV-export internship applications.
- **Resume Compatibility Analyzer:** Upload PDF resumes (processed strictly in memory, max 5 MB) or paste text, extract normalized skills without external AI APIs, compute smoothed TF-IDF cosine similarity, review honest recommendations, save analyses with job description snapshots, and compare resume revisions.

## Local Setup

### 1. Backend (`InternTrack/backend`)
Copy `.env.example` to `.env` and set your MongoDB connection string:
```bash
cd InternTrack/backend
cp .env.example .env
npm install
npm start
```

### 2. Frontend (`InternTrack/frontend`)
Optionally copy `.env.example` to `.env` if your backend runs on a non-default URL (`http://localhost:5000`):
```bash
cd InternTrack/frontend
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173` directly to access the dashboard.

## Running Checks
- Backend tests: `cd InternTrack/backend && npm test`
- Frontend lint & build: `cd InternTrack/frontend && npm run lint && npm run build`
- Frontend date utility tests: `cd InternTrack/frontend && node --test tests/dateUtils.test.js`
