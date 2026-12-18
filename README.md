# InternTrack — Intelligent Internship Management, Resume Intelligence & Career Analytics Platform

InternTrack is a local, single-user MERN stack application built to help computer science and data students manage internship applications end-to-end — from parsing job descriptions and comparing resumes locally to mapping skill gaps, generating a personalized study roadmap, ranking opportunities with transparent formulas, and managing recruitment stages on a Kanban pipeline.

> **Security & Deployment Scope:** InternTrack is intentionally built as a **local, single-user application** with **no authentication, user accounts, or JWT sessions**. The Express backend binds to `127.0.0.1` (localhost) by default (`HOST=127.0.0.1`). Authentication, multi-user authorization, rate limiting, and HTTPS termination would be required before deploying to any public or shared host.

---

## Table of Contents

1. [Project Overview & Motivation](#1-project-overview--motivation)
2. [Problem Statement](#2-problem-statement)
3. [Implemented Features](#3-implemented-features)
4. [Technology Stack](#4-technology-stack)
5. [System Architecture](#5-system-architecture)
6. [Project Folder Structure](#6-project-folder-structure)
7. [Database Models](#7-database-models)
8. [API Documentation](#8-api-documentation)
9. [Algorithm Explanations](#9-algorithm-explanations)
10. [Installation & Environment Configuration](#10-installation--environment-configuration)
11. [Startup & Automated Testing Instructions](#11-startup--automated-testing-instructions)
12. [Actual Test & Verification Results](#12-actual-test--verification-results)
13. [Security, Privacy & Intentional Design Decisions](#13-security-privacy--intentional-design-decisions)
14. [Known Limitations & Future Enhancements](#14-known-limitations--future-enhancements)
15. [Screenshots](#15-screenshots)
16. [AI-Assisted Development Summary](#16-ai-assisted-development-summary)

---

## 1. Project Overview & Motivation

Applying for internships typically requires switching between messy spreadsheets, disconnected notes, online resume checkers that require uploading private PDFs to third-party servers, and ad-hoc guesswork about what to study next.

InternTrack consolidates these workflows inside one private local workspace backed by MongoDB Atlas. All resume text extraction, skill matching, TF-IDF similarity scoring, job description parsing, learning prioritization, and opportunity ranking execute locally in deterministic JavaScript without paid external AI or LLM APIs.

---

## 2. Problem Statement

Students tracking dozens of internship postings struggle to answer five practical questions reliably:
1. **Execution tracking:** Which applications are waiting for follow-up or approaching a deadline, and how have statuses progressed over time?
2. **Tailoring:** How well does my current resume overlap with a specific internship posting (without leaking my resume to external cloud tools)?
3. **Structured extraction:** What skills, eligibility constraints, stipend ranges, work modes, and deadlines are buried inside raw job descriptions?
4. **Prioritized learning:** Across *all* saved opportunities, which missing required skills matter most to learn next?
5. **Decision support:** Given limited time, which saved internships align best with my verified skills, target roles, stipend expectations, work mode, and location preferences?

---

## 3. Implemented Features

### Core Application Tracking & Dashboard (`/`, `/applications`, `/applications/new`, `/applications/edit`)
- **Application CRUD:** Create, inspect, edit, and delete internship applications with company, role, whole-number monthly stipend, status (`Applied`, `Shortlisted`, `Interview`, `Selected`, `Rejected`), platform (`LinkedIn`, `Unstop`, `Internshala`, `Company Website`, `Referral`, `Other`), work mode (`Remote`, `Hybrid`, `On-site`, `Not specified`), priority (`Low`, `Medium`, `High`), application link, job description, structured job details, and notes.
- **Editable Dates & Calendar Accuracy:** Calendar-date utilities (`frontend/src/utils/dateUtils.js`) avoid UTC/local timezone drift across plain `YYYY-MM-DD` strings and UTC-midnight timestamps. Application dates remain editable so students can correct entry mistakes.
- **Dashboard Analytics:** Summary KPI cards, application status distribution chart, platform response rates, 4-week activity chart, automated **Follow-up Recommendations** (applications in `Applied` status with >= 7 days since application/follow-up + one-click **Mark as Followed Up**), **Deadline Alerts** (overdue / due within 7 days), plus compact widgets for **Skill Intelligence Summary** and **Top Ranked Opportunities**.
- **Search, Filtering & Safe CSV Export:** Filter applications by status or company/role keyword, and export records cleanly with UTF-8 BOM and spreadsheet-formula injection protection (`=`, `+`, `-`, `@`, tab/newline prefix escaping).

### Kanban Recruitment Pipeline & Status History (`/pipeline`)
- **Five-Column Kanban Board:** Horizontally arranged columns (`Applied`, `Shortlisted`, `Interview`, `Selected`, `Rejected`) with container-scoped horizontal scrolling (`.kanban-board-scroll`), live stage counts, empty column states, high-priority card highlights, overdue/due-soon deadline badges, and optional Opportunity Ranking compatibility badges.
- **Drag-and-Drop & Accessible Quick Status Controls:** Native HTML5 drag-and-drop across stage columns alongside keyboard- and touch-friendly **Move Stage** and **Priority** dropdowns on Kanban cards and **Quick Status** dropdowns on **My Applications** cards. Per-application `updatingStatusIds` state prevents duplicate requests, and optimistic card moves roll back cleanly if an API update fails.
- **Persistent Status History Timeline & Atomic Updates:** Every genuine status transition (from Kanban drag-and-drop, Quick Status dropdown, Undo, or Edit Form) atomically appends `{ previousStatus, newStatus, changedAt }` in MongoDB, ignores unchanged statuses, blocks client-forged `statusHistory` payloads, and displays a timeline modal (`StatusHistory.jsx`) without fabricating entries for legacy records.
- **Stale-Safe Undo:** Quick status updates expose an **Undo Status Change** banner that passes `expectedCurrentStatus` and `expectedUpdatedAt` via `PUT /api/applications/:id` so reversals persist cleanly in history while returning `409 Conflict` if newer changes occurred in the meantime.
- **Pipeline Filters & Search:** Filter cards by company/role search, platform, priority, work mode, and deadline window (`Overdue`, `Due Within 7 Days`, `Upcoming`, `No Deadline`) with live counts and reset controls.

### Job Description Analyzer (`/job-analyzer`)
- **Rule-Based Field Extraction:** Parses pasted job descriptions into company, role, work mode, location, duration, monthly stipend/range (distinguishing annual CTC / qualitative text cleanly), unambiguous vs. ambiguous deadlines, CGPA/percentage minimums, educational qualifications, eligible academic years, responsibilities, selection steps, suggested platform, and application URLs.
- **Explicit vs. Preferred vs. Inferred Skills & Promotion:** Separates explicitly **Required Technical Skills**, **Preferred Technical Skills**, **Inferred Skills** (detected in responsibilities/role prose), and **Soft Skills**. Displays editable tags (`EditableTagList.jsx`) with missing/ambiguous warnings and an inline **Promote to Required** action (`↑ Required`) for inferred skills.
- **Workflow Integration:** Create a new internship application directly from reviewed fields, attach structured details to an existing application, or send reviewed skills directly into Resume Compatibility Analyzer.

### Resume Compatibility Analyzer (`/resume-analyzer`)
- **In-Memory PDF Extraction & Text Input:** Accepts PDF uploads up to 5 MB (processed strictly in memory via `multer` + `pdf-parse` without ever writing PDFs to disk, validating magic bytes `%PDF-`, and returning clear guidance for malformed, password-protected, or scanned PDFs) or pasted resume text (up to 50,000 characters), paired with an existing application's JD or pasted JD text.
- **Separate Non-Blended Scores:** Reports dictionary-based **Skill Match %** separately alongside smoothed **TF-IDF Document Similarity %** (cosine similarity), plus **Required Skill Coverage**, **Preferred Skill Coverage**, and informational **Inferred Skill Overlap** when classification is available. Returns `Not available` when zero tracked JD skills exist rather than `0%`.
- **Actionable Honest Recommendations & Privacy Controls:** Highlights matched skills and suggests adding real examples or learning missing skills without ever advising users to claim unpossessed experience. Saves analysis metadata and JD snapshots (`resumeTextSaved` defaults to `false`; resume text stored only on explicit opt-in), supports revision comparison between analyses of the same job, and offers **Review & Import Detected Skills** into Personal Skill Profile.

### Skill Intelligence & Learning Roadmap (`/skill-intelligence`)
- **Personal Skill Profile:** Maintain confirmed personal skills with manual add/edit/remove, automatic dictionary alias normalization (`js` → `JavaScript`, `py` → `Python`, `nodejs` → `Node.js`, `k8s` → `Kubernetes`), case-insensitive duplicate prevention, custom unlisted skills across 15 skill categories, optional proficiency (`Not specified`, `Beginner`, `Intermediate`, `Advanced`), and review-before-confirm import from saved resume analyses (defaulting proficiency to `Not specified`).
- **Multi-Application Skill Gap & Demand Analytics:** Calculates Required/Preferred/Inferred Skill Coverage, Required/Preferred/Overall Demand %, Role-wise demand breakdowns, and separate Soft Skill tracking across usable internship records (listing excluded postings with insufficient JD/skill data and showing subset vs. all-application scope banners).
- **Personalized Learning Roadmap:** Prioritizes missing skills strictly by tier (**Required → Preferred → Inferred**), weighted by demand frequency, target role alignment, High-priority applications, and user-prioritized postings. Supplies curated learning topics, practice exercises, mini-projects, prerequisite readiness indicators, persistent progress (`Not Started`, `Learning`, `Completed`) + study notes, and explicit user confirmation before adding a completed topic into Personal Skill Profile.
- **Reusable Compatibility Utility:** Exposes `computeApplicationSkillCompatibility` in `skillGapService.js`, consumed by Opportunity Ranking.

### Intelligent Opportunity Ranking (`/opportunity-ranking`)
- **Six Weighted Ranking Factors:** Evaluates internships across **Required Skill Compatibility (40%)**, **Preferred Skill Compatibility (10%)**, **Monthly Stipend (20%)**, **Career Role Relevance (15%)**, **Work Mode Preference (10%)**, and **Location Preference (5%)**, with interactive weight sliders/inputs that normalize to 100% and a **Reset to Defaults** button.
- **Data Completeness Safeguards:** Separates **Fully Evaluated (`>= 85%`)**, **Partially Evaluated (`35%–84%`)**, and **Insufficient Data (`< 35%` weight coverage)** opportunities so poorly documented postings cannot outrank well-documented opportunities.
- **Transparent Factor Breakdown & Side-by-Side Comparison:** Shows expandable factor-by-factor raw scores, configured normalized weights, weighted contributions, unavailability reasons, rule-based recommendations, optional `ResumeAnalysis` reference metrics (never substituting for required skill coverage), 11 filters + 6 display sorts (preserving `#` Weighted Rank badges), inline priority editing, and side-by-side comparison for up to 3 opportunities.

---

## 4. Technology Stack

Verified directly against [backend/package.json](InternTrack/backend/package.json) and [frontend/package.json](InternTrack/frontend/package.json):

| Layer | Technologies Used |
| --- | --- |
| **Frontend UI & Routing** | React `^19.3.1`, Vite `^8.4.3`, `react-router-dom` `^7.18.8`, Native `fetch` API (`frontend/src/api/client.js`), Custom CSS (`frontend/src/index.css`) |
| **Backend Server & API** | Node.js (`v24.15.0` verified), Express `^5.3.0`, Mongoose `^9.13.5`, `cors` `^2.8.6`, `dotenv` `^18.0.10` |
| **Database** | MongoDB Atlas (local connection config via `MONGO_URI` in `backend/.env`) |
| **PDF & Local NLP Processing** | `multer` `^2.5.0` (memory storage), `pdf-parse` `^2.4.5`, pure JavaScript dictionary/regex/TF-IDF services |
| **Linting, Build & Testing** | Node.js built-in test runner (`node --test`), Oxlint `^1.97.0`, Vite production bundler |

*Note: InternTrack does **not** use Axios, Redux, Tailwind CSS, Python, Jest, Vitest, Docker, GitHub Actions, trained machine learning models, or external LLM/AI APIs.*

---

## 5. System Architecture

```mermaid
flowchart TB
    User["Student Browser (http://localhost:5173)"] --> Router["React SPA & Router (App.jsx)"]
    Router --> Views["Pages: Dashboard, My Applications, Pipeline, Resume Analyzer, JD Analyzer, Skill Intelligence, Opportunity Ranking"]
    Views --> Client["Native Fetch API Client (frontend/src/api/client.js)"]

    Client -->|"JSON / multipart FormData"| ExpressApp["Express 5 API Server (127.0.0.1:5000 / app.js)"]

    ExpressApp --> AppRoutes["/api/applications"]
    ExpressApp --> ResumeRoutes["/api/resume-analyzer"]
    ExpressApp --> JDRoutes["/api/job-descriptions"]
    ExpressApp --> SkillRoutes["/api/skill-intelligence"]
    ExpressApp --> RankRoutes["/api/opportunity-ranking"]

    ResumeRoutes --> Services["Local JS Services: pdfExtractionService, skillExtractorService, similarityService, recommendationService"]
    JDRoutes --> JDService["jobDescriptionAnalyzerService"]
    SkillRoutes --> GapServices["skillGapService & learningRoadmapService"]
    RankRoutes --> RankService["opportunityRankingService"]

    AppRoutes --> Models["Mongoose Models"]
    ResumeRoutes --> Models
    SkillRoutes --> Models
    RankRoutes --> Models

    Models --> Mongo[(MongoDB Atlas - interntrack DB)]
```

---

## 6. Project Folder Structure

```text
Intern/                                      # Actual Git repository root
├── README.md                                # Complete assessment & technical README
├── screenshots/                             # Verified application screenshots
│   ├── Screenshot 2026-12-18 155124.png
│   ├── Screenshot 2026-12-18 155132.png
│   ├── Screenshot 2026-12-18 155150.png
│   ├── Screenshot 2026-12-18 155210.png
│   ├── Screenshot 2026-12-18 155218.png
│   ├── Screenshot 2026-12-18 155229.png
│   ├── Screenshot 2026-12-18 155245.png
│   └── Screenshot 2026-12-18 155256.png
└── InternTrack/
    ├── .gitignore                           # Ignores node_modules/, .env, dist/
    ├── CODE0_LOG.md                         # Audited Code0 activity log (Activities 1-4)
    ├── README.md                            # Module pointer / synchronized summary
    ├── backend/
    │   ├── .env.example                     # Safe placeholder environment variables
    │   ├── app.js                           # Express factory, CORS, 250kb JSON limit, routers
    │   ├── server.js                        # Loopback HTTP server & MongoDB connection
    │   ├── package.json
    │   ├── controllers/
    │   │   ├── applicationController.js
    │   │   ├── jobDescriptionController.js
    │   │   ├── opportunityRankingController.js
    │   │   ├── resumeAnalyzerController.js
    │   │   └── skillIntelligenceController.js
    │   ├── models/
    │   │   ├── Application.js
    │   │   ├── LearningProgress.js
    │   │   ├── RankingPreferences.js
    │   │   ├── ResumeAnalysis.js
    │   │   └── SkillProfile.js
    │   ├── routes/
    │   │   ├── applicationRoutes.js
    │   │   ├── jobDescriptionRoutes.js
    │   │   ├── opportunityRankingRoutes.js
    │   │   ├── resumeAnalyzerRoutes.js
    │   │   └── skillIntelligenceRoutes.js
    │   ├── services/
    │   │   ├── jobDescriptionAnalyzerService.js
    │   │   ├── learningRoadmapService.js
    │   │   ├── opportunityRankingService.js
    │   │   ├── pdfExtractionService.js
    │   │   ├── recommendationService.js
    │   │   ├── similarityService.js
    │   │   ├── skillExtractorService.js
    │   │   └── skillGapService.js
    │   └── tests/
    │       ├── helpers/
    │       │   ├── memoryStore.js
    │       │   └── pdfFixtures.js
    │       ├── application.model.test.js
    │       ├── duplicate-key.test.js
    │       ├── jobDescriptionAnalyzer.test.js
    │       ├── nlpAndPdf.test.js
    │       ├── opportunityRanking.test.js
    │       ├── pipelineStatusHistory.test.js
    │       ├── resumeAnalyzerApi.test.js
    │       └── skillIntelligence.test.js
    └── frontend/
        ├── .env.example
        ├── .oxlintrc.json
        ├── index.html
        ├── package.json
        ├── vite.config.js
        ├── src/
        │   ├── App.jsx
        │   ├── index.css
        │   ├── main.jsx
        │   ├── api/client.js
        │   ├── utils/
        │   │   ├── dateUtils.js
        │   │   └── pipelineUtils.js
        │   └── components/
        │       ├── AnalysisHistory.jsx
        │       ├── ApplicationForm.jsx
        │       ├── ApplicationsList.jsx
        │       ├── Dashboard.jsx
        │       ├── EditableTagList.jsx
        │       ├── JobDescriptionAnalyzer.jsx
        │       ├── KanbanCard.jsx
        │       ├── KanbanColumn.jsx
        │       ├── LearningRoadmap.jsx
        │       ├── OpportunityComparison.jsx
        │       ├── OpportunityFilters.jsx
        │       ├── OpportunityRanking.jsx
        │       ├── Pipeline.jsx
        │       ├── PipelineFilters.jsx
        │       ├── RankedOpportunityCard.jsx
        │       ├── RankingPreferences.jsx
        │       ├── ResumeAnalyzer.jsx
        │       ├── ResumeResults.jsx
        │       ├── ScoreBreakdown.jsx
        │       ├── SkillCoverage.jsx
        │       ├── SkillDemandChart.jsx
        │       ├── SkillFilters.jsx
        │       ├── SkillGapBreakdown.jsx
        │       ├── SkillIntelligence.jsx
        │       ├── SkillProfile.jsx
        │       └── StatusHistory.jsx
        └── tests/
            ├── apiClient.test.js
            ├── dateUtils.test.js
            └── pipelineUtils.test.js
```

---

## 7. Database Models

All data lives in MongoDB database `interntrack` (no `userId` ownership since this is a local single-user app):

1. **`Application`** (`InternTrack/backend/models/Application.js`)
   - Core fields: `company` (req, <= 100 chars), `role` (req, <= 100 chars), `stipend` (whole integer `>= 0`), `status` (`Applied | Shortlisted | Interview | Selected | Rejected`), `platform` (`LinkedIn | Unstop | Internshala | Company Website | Referral | Other`), `workMode` (`Remote | Hybrid | On-site | Not specified`), `priority` (`Low | Medium | High`), `appliedDate`, `deadline`, `lastFollowUp`, `applicationLink` (`http`/`https` validated, <= 2048 chars), `jobDescription` (<= 20,000 chars), `notes` (<= 2,000 chars), timestamps.
   - `statusHistory`: Array of `{ previousStatus, newStatus, changedAt }` (defaults to `[]`; updated only server-side on actual status transitions).
   - `structuredJobDetails`: Subdocument `{ requiredTechnicalSkills, preferredTechnicalSkills, inferredSkills, softSkills, educationalQualifications, eligibleAcademicYears, minimumCgpaOrPercentage, stipendText, stipendMin, stipendMax, duration, location, selectionProcess, responsibilities, analyzedAt }` (defaults to `null`).
2. **`ResumeAnalysis`** (`InternTrack/backend/models/ResumeAnalysis.js`)
   - Links to `application` (`ObjectId`), `applicationSnapshot` (`company`, `role`), `resumeLabel`, `sourceType` (`pdf | text`), `resumeTextSaved` (`false` by default), opt-in `resumeText` (`null` by default, <= 50,000 chars), `jobDescriptionSnapshot` (<= 20,000 chars), `skillMatchScore` (`0–100 | null`), `documentSimilarityScore` (`0–100`), matched/missing/extra/job/resume skill lists, `requiredSkillCoverage`, `preferredSkillCoverage`, `inferredSkillCoverage`, `recommendations`, and `disclaimer`.
3. **`SkillProfile`** (`InternTrack/backend/models/SkillProfile.js`)
   - Singleton document (`profileKey: "default"`, unique), `targetRole` (synchronized with `RankingPreferences`), `prioritizedApplicationIds`, and `skills` subdocuments `{ name, category (15 categories), proficiency ("Not specified" | "Beginner" | "Intermediate" | "Advanced"), source ("manual" | "resume_import" | "learning_confirmed"), addedAt }`.
4. **`LearningProgress`** (`InternTrack/backend/models/LearningProgress.js`)
   - Per-skill progress tracking: `skillName`, `skillKey` (unique lowercase), `status` (`Not Started | Learning | Completed`), `notes` (<= 1,000 chars), `completedAt`, `confirmedInProfile` (`Boolean`).
5. **`RankingPreferences`** (`InternTrack/backend/models/RankingPreferences.js`)
   - Singleton document (`preferenceKey: "default"`, unique): `weights` (`requiredSkills: 40`, `preferredSkills: 10`, `stipend: 20`, `roleRelevance: 15`, `workMode: 10`, `location: 5`), `targetRoles`, `preferredWorkModes`, `preferredCities`, `willingToRelocate` (`true`), `preferredCurrency` (`₹ | $ | €`), `minAcceptableStipend`, `desiredStipend`, `includeRejected` (`false`), `includeSelected` (`true`), `excludeBelowMinStipend` (`false`).

---

## 8. API Documentation

Base URL (default): `http://127.0.0.1:5000` (Express JSON limit: `250kb`, unmatched `/api/*` routes return structured JSON `404`).

| Feature | Method & Endpoint | Purpose & Key Notes |
| --- | --- | --- |
| **Applications** | `POST /api/applications` | Create application (ignores forged `statusHistory`; initializes `statusHistory: []`). Returns `201` or `400`/`409`. |
| | `GET /api/applications` | List all applications sorted newest-first (`createdAt: -1`). |
| | `GET /api/applications/:id` | Fetch single application (`400` invalid ObjectId, `404` missing). |
| | `PUT /api/applications/:id` | Update fields and perform centralized atomic status transition + `statusHistory` append; also serves **Undo** via optional `expectedCurrentStatus` & `expectedUpdatedAt` (`409` on conflict, `400` invalid input/status). |
| | `DELETE /api/applications/:id` | Delete single application cleanly (`400`/`404`/`200`). |
| **Job Description Analyzer** | `POST /api/job-descriptions/analyze` | Parse `jobDescription` (10–20,000 chars) into structured metadata & separated skill tiers (`400` on invalid bounds). |
| **Resume Analyzer** | `POST /api/resume-analyzer/analyze` | Analyze multipart `resumePdf` (<= 5 MB in memory) or JSON `resumeText` vs. JD; optionally save snapshot/history when `save=true` (`200`/`201`/`400`/`404`/`413`). |
| | `GET /api/resume-analyzer/analyses` | List saved analyses (optional `?applicationId=`). |
| | `GET /api/resume-analyzer/analyses/:id` | Retrieve single saved analysis (`400`/`404`). |
| | `DELETE /api/resume-analyzer/analyses/:id` | Delete single saved analysis (`400`/`404`). |
| | `GET /api/resume-analyzer/compare` | Compare two saved analyses for the same application (`?baselineId=...&revisedId=...`), returning score deltas and skills gained/lost. |
| **Skill Intelligence** | `GET /api/skill-intelligence/profile` | Retrieve or initialize singleton Personal Skill Profile, taxonomy categories, and proficiencies. |
| | `PUT /api/skill-intelligence/profile` | Replace/update profile skills (max 200), `targetRole`, or `prioritizedApplicationIds`. |
| | `POST /api/skill-intelligence/profile/skills` | Normalize, deduplicate, and add/update a single skill (or confirm a completed roadmap skill via `markConfirmedLearning`). |
| | `DELETE /api/skill-intelligence/profile/skills/:skillName` | Remove skill cleanly by raw/normalized name (`404` if absent). |
| | `GET /api/skill-intelligence/resume-import-candidates` | List unique detected `resumeSkills` across saved `ResumeAnalysis` docs (without exposing raw `resumeText`). |
| | `POST /api/skill-intelligence/profile/import-resume` | Import user-confirmed resume skills defaulting proficiency to `"Not specified"`. |
| | `GET /api/skill-intelligence/analytics` | Return Skill Gap metrics, role/category breakdowns, soft skill track, and ranked Learning Roadmap (`role`, `company`, `platform`, `status`, `workMode`, `priority`, `excludeRejectedAndSelected`, `skillCategory`, `requirementType`, `matchFilter`). |
| | `GET /api/skill-intelligence/roadmap` | Return Learning Roadmap and progress summary (`targetRole`, `prioritizedApplicationIds`, filters). |
| | `PUT /api/skill-intelligence/roadmap/progress` | Upsert `{ skillName, status, notes }` (`Not Started \| Learning \| Completed`) without auto-adding to `SkillProfile`. |
| **Opportunity Ranking** | `GET /api/opportunity-ranking/preferences` | Fetch persisted weights/preferences and synchronized `SkillProfile.targetRole` fallback. |
| | `PUT /api/opportunity-ranking/preferences` | Validate and save weights (`0–100`), target roles (synced back to `SkillProfile`), work modes, cities, currency, stipends (`400` if `min > desired` or invalid). |
| | `POST /api/opportunity-ranking/preferences/reset` | Reset factor weights to `40/10/20/15/10/5` and clear threshold/preference filters. |
| | `GET /api/opportunity-ranking/rankings` | Rank/filter/sort applications with completeness tiers, factor breakdowns, explanations, recommendations, and optional resume reference (`company`, `role`, `platform`, `status`, `workMode`, `location`, `priority`, `minStipend`, `maxStipend`, `minScore`, `minRequiredCoverage`, `completenessTier`, `excludeBelowMinStipend`, `sortBy`). |
| | `GET /api/opportunity-ranking/explanations/:applicationId` | Detailed 6-factor score breakdown for one application (`400`/`404`). |

---

## 9. Algorithm Explanations

1. **Dictionary Skill Extraction & Alias Normalization (`skillExtractorService.js`):**
   - Boundary-aware regex rules map variations to canonical skill names (e.g., `js`/`es6` → `JavaScript`, `py` → `Python`, `node`/`nodejs` → `Node.js`, `k8s` → `Kubernetes`) with negative lookaheads preventing `Java` from matching `JavaScript`, and case-sensitive single-token protections preventing English prose false positives for `C`, `R`, `Go`, and `.NET`.
   - `normalizeSkillName` handles single custom or dictionary skill strings cleanly without clobbering unknown skills (e.g., `Snowflake`, `Terraform`).

2. **TF-IDF & Cosine Similarity (`similarityService.js`):**
   - Tokenizes text (`[a-z0-9+#.]+`), filters English stopwords, builds term-frequency maps $tf$, computes smoothed Inverse Document Frequency for $N = 2$ documents:
     $$\text{IDF}(t) = \ln\left(\frac{N + 1}{\text{df}(t) + 1}\right) + 1$$
     and returns $\text{round}(\cos(\theta) \times 100) \in [0, 100]$.
   - Identical non-empty texts score `100%`; completely disjoint texts score `0%`.
   - *Disclaimer:* Resume skill match and TF-IDF similarity estimate keyword and vocabulary overlap — they are **not** ATS scores or hiring probabilities. InternTrack uses **no** trained machine learning models or external LLMs.

3. **Required, Preferred & Inferred Classification (`skillExtractorService.js`):**
   - Uses section headings (`Required Skills`, `Preferred Skills`, `Responsibilities`, etc.) and sentence-level inline cues (`must have`, `preferred`, `nice to have`), assigning technical skills with strict precedence **`Required > Preferred > Inferred`**.
   - **Soft Skills** (`Communication`, `Problem Solving`, etc.) are extracted into a separate list.
   - **Inferred skills** (from responsibilities or general prose) remain informational and are excluded from mandatory skill coverage calculations unless manually promoted by the user (`↑ Required` in Job Description Analyzer).

4. **Skill Coverage & Demand Percentages (`skillGapService.js`):**
   - Deduplicates skills within each internship and counts each posting at most once per overall skill Set while preserving tier-specific counts across different postings:
     $$\text{Required Coverage (\%)} = \frac{|\text{Unique Required} \cap \text{Confirmed Profile}|}{|\text{Unique Required}|} \times 100$$
     $$\text{Preferred Coverage (\%)} = \frac{|\text{Unique Preferred} \cap \text{Confirmed Profile}|}{|\text{Unique Preferred}|} \times 100$$
     $$\text{Demand (\%)} = \frac{\text{Internships listing skill in tier}}{\text{Total analyzed internships}} \times 100$$
   - Zero denominators return `null` and display `"Unavailable"` cleanly rather than `0%`.

5. **Learning Roadmap Prioritization (`learningRoadmapService.js`):**
   - Ranks unconfirmed missing skills strictly by tier rank (`3 = Required`, `2 = Preferred`, `1 = Inferred`), then intra-tier `priorityScore`:
     $$40 \cdot \text{requiredCount} + 15 \cdot \text{preferredCount} + 5 \cdot \text{inferredCount} + 10 \cdot \text{overallCount} + 25 \cdot \text{targetRoleMatches} + 20 \cdot \text{highPriorityMatches} + 30 \cdot \text{userPrioritizedMatches}$$
   - Supplies deterministic curated topics, exercises, mini-projects, and prerequisite readiness without inventing external URLs or certificates. Completed topics require explicit user confirmation before being added to `SkillProfile`.

6. **Weighted Opportunity Ranking & Data Completeness (`opportunityRankingService.js`):**
   - Default weights: **Required Skills 40%**, **Preferred Skills 10%**, **Monthly Stipend 20%**, **Role Relevance 15%**, **Work Mode 10%**, **Location 5%** (user weights $W_i \ge 0$ automatically normalize to $w_i$ summing to 100%).
   - Individual factor rules: Stipend uses guaranteed floor $\min(100, \lfloor \text{minMonthly} / \text{desiredStipend} \times 100 \rfloor)$ and marks unknown (`stipend: 0` without unpaid markers), annual CTC, or mismatched currency as unavailable; Role Relevance matches normalized titles/transparent keyword families (`100` exact, `90` containment, `75` same domain group, `55` adjacent domain, `0` unrelated); Work Mode (`100` exact, `50` Hybrid compromise, `0` conflict, `null` Not specified); Location (`100` Remote without conflicting city or matching preferred city, `50` non-matching city with relocation, `0` conflict without relocation, `null` unknown on-site city).
   - Weighted formula over **available** factors only:
     $$\text{Overall Score (\%)} = \text{round}\left(\frac{\sum_{i \in \text{Available}} \text{score}_i \cdot \frac{w_i}{100}}{\sum_{i \in \text{Available}} \frac{w_i}{100}}\right)$$
   - **Data Completeness (%)** is tracked separately:
     $$\text{Data Completeness (\%)} = \sum_{i \in \text{Available}} w_i$$
   - Opportunities with `< 35%` Data Completeness (or zero weights) display `"Insufficient Data"` and remain separated below evaluated items; ties break deterministically by `Overall Score DESC → Data Completeness DESC → Required Skill Coverage DESC → applicationId ASC`.

7. **Kanban Status History & Concurrency Protection (`applicationController.js`):**
   - Uses conditional atomic MongoDB updates (`findOneAndUpdate` locking `_id` and current `status` with `$set` + `$push: { statusHistory }`) when connected to Mongoose/MongoDB and verifies optional `expectedCurrentStatus` and `expectedUpdatedAt` tokens (`409 Conflict` if stale or racing).

---

## 10. Installation & Environment Configuration

**Prerequisites:**
- **Node.js:** `v20.19+` / `v22+` / `v24+` recommended (**verified on Node.js `v24.15.0` and `npm 11.12.1`**)
- **MongoDB Atlas** cluster (or local MongoDB URI)

**Environment Setup:**
1. Backend (`InternTrack/backend/.env` — never commit real `.env` files):
   ```bash
   cd InternTrack/backend
   cp .env.example .env
   ```
   Edit `.env` with your MongoDB connection string:
   ```env
   MONGO_URI=<your-mongodb-connection-string>
   PORT=5000
   HOST=127.0.0.1
   CORS_ORIGIN=http://localhost:5173
   ```
2. Frontend (`InternTrack/frontend/.env`, optional — defaults safely to `http://localhost:5000`):
   ```bash
   cd InternTrack/frontend
   cp .env.example .env
   ```

---

## 11. Startup & Automated Testing Instructions

### Start Backend & Frontend
```bash
# Terminal 1 — Install & start backend (binds to http://127.0.0.1:5000)
cd InternTrack/backend
npm install
npm start

# Terminal 2 — Install & start frontend dev server (http://localhost:5173)
cd InternTrack/frontend
npm install
npm run dev
```

### Run Syntax Checks, Automated Tests, Lint & Build
```bash
# Backend syntax validation (PowerShell 5.1)
cd InternTrack/backend
Get-ChildItem -Recurse -Filter *.js | Where-Object { $_.FullName -notmatch '\\node_modules\\' } | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }

# Backend test suite (Node built-in test runner)
npm test

# Frontend lint, production build, and unit tests
cd ../frontend
npm run lint
npm run build
node --test tests/dateUtils.test.js tests/apiClient.test.js tests/pipelineUtils.test.js
```

---

## 12. Actual Test & Verification Results

Latest observed checks run against the final source state:

- **Backend Syntax Check (`node --check` on all non-`node_modules` `.js` files):** Passed (`0` errors).
- **Backend Automated Test Suite (`npm test`):** **54 / 54 tests passed across 14 suites, 0 failed**, executing via MongoDB-compatible Mongoose validation + in-memory store with clean server teardown (`afterEach`).
  - Covered suites: Application schema validation (7), ResumeAnalysis validation (1), Duplicate-key `E11000` & credential-sanitization / non-uniqueness checks (3), JD extraction logic (7), JD HTTP APIs (2), Skill aliases & false-positive guards (4), TF-IDF similarity & honest recommendations (2), PDF validation & bounds (7), Opportunity Ranking algorithms & Section 16 verification dataset (5), Opportunity Ranking HTTP APIs (2), Kanban Pipeline, atomic history & Undo (4), Single-user Applications & Resume Analyzer HTTP API (3), Skill Intelligence gap & roadmap math (5), Skill Intelligence HTTP APIs (2).
- **Frontend Lint (`npm run lint` / Oxlint):** **0 warnings, 0 errors** across `35` files.
- **Frontend Production Build (`npm run build` / Vite):** Built cleanly in `346ms` (`52` modules).
- **Frontend Unit Tests (`node --test`):** **8 / 8 tests passed across 3 suites** (`dateUtils`, `apiClient`, `pipelineUtils`).
- **Live Integration & MongoDB Atlas Verification:** Verified CRUD, Resume Analyzer PDF/text paths, JD Analyzer extraction, Skill Intelligence 3-internship dataset metrics, Opportunity Ranking dataset & live `Gamma Systems` breakdown (`42%` vs theoretical `52%` confirmed strictly input-driven), and Kanban atomic `statusHistory` + `409` stale-undo checks against running Express (`127.0.0.1:5000`) + MongoDB Atlas, restoring user preferences/profile and preserving all `3` existing records intact.
- **Chrome Browser Automation Status:** Automated Chrome DevTools browser verification could **not** execute in this environment because Google Chrome remote debugging (`chrome://inspect/#remote-debugging` / `DevToolsActivePort`) was inactive on the host. Manual UI verification was instead captured visually across the eight primary views shown in [Section 15](#15-screenshots).

---

## 13. Security, Privacy & Intentional Design Decisions

- **Secrets Hygiene:** `InternTrack/.gitignore` excludes `.env`, `node_modules/`, and `dist/`. Only `.env.example` placeholder templates are tracked in Git. Git history scan across all commits found zero `.env` or personal `.pdf` files tracked.
- **Local Loopback Binding & Error Sanitization:** Express binds to `127.0.0.1` by default, limits JSON bodies to `250kb`, validates ObjectIds and enums before writes, strips forged client `statusHistory`, and scrubs `mongodb://` / `mongodb+srv://` / `MONGO_URI=` tokens from controller 500 error logs.
- **Resume Privacy Controls:** Uploaded PDFs (max 5 MB, `%PDF-` signature checked) are parsed strictly in memory (`multer.memoryStorage()`) and never written to disk. `resumeText` is discarded unless the user explicitly checks the opt-in persistence box.
- **Intentional Local Single-User Design Decisions:** No user authentication is included (local workspace), repeated applications for the same company/role are allowed with a frontend confirmation prompt, `appliedDate` stays editable, and full lists are loaded without breaking aggregate Dashboard, Skill Intelligence, or Opportunity Ranking calculations.

---

## 14. Known Limitations & Future Enhancements

### Known Limitations
1. **No Authentication / Multi-Tenancy:** Suitable only for single-user local execution until authentication, session/JWT security, and per-user data scoping are added.
2. **Dictionary + Rule-Based Extraction Boundaries:** Skill and field extraction cover curated dictionaries and structured/prose regex heuristics; unusual layouts or niche unlisted terms during prose scanning require review/editing in Job Description Analyzer.
3. **Cross-Currency Stipend Normalization:** Postings in foreign currencies (`$` / `€` when comparing against `₹`) mark stipend as unavailable rather than guessing live exchange rates.
4. **Pending Manual Chrome Capture:** Live automated browser DOM verification awaits manual execution or enabling `chrome://inspect/#remote-debugging`.

### Planned / Logical Future Enhancements
- User authentication and per-user workspace isolation before any public hosting.
- Server-side multi-currency stipend conversion rates (optional/configurable).
- Dark mode theme toggle and exportable Markdown/PDF study roadmaps.

---

## 15. Screenshots

All eight application pages verified cleanly with sample data (`google`, `microsoft`, `Tcs`) and zero credentials or sensitive resume data exposed:

### 1. Dashboard (`/`)
![InternTrack Dashboard](screenshots/Screenshot%202026-12-18%20155124.png)

### 2. My Applications (`/applications`)
![My Applications](screenshots/Screenshot%202026-12-18%20155132.png)

### 3. Application Pipeline — Kanban Board (`/pipeline`)
![Application Pipeline](screenshots/Screenshot%202026-12-18%20155150.png)

### 4. New / Edit Application Form (`/applications/new`)
![New Application Form](screenshots/Screenshot%202026-12-18%20155210.png)

### 5. Job Description Analyzer (`/job-analyzer`)
![Job Description Analyzer](screenshots/Screenshot%202026-12-18%20155218.png)

### 6. Resume Compatibility Analyzer (`/resume-analyzer`)
![Resume Compatibility Analyzer](screenshots/Screenshot%202026-12-18%20155229.png)

### 7. Skill Intelligence (`/skill-intelligence`)
![Skill Intelligence](screenshots/Screenshot%202026-12-18%20155245.png)

### 8. Intelligent Opportunity Ranking (`/opportunity-ranking`)
![Intelligent Opportunity Ranking](screenshots/Screenshot%202026-12-18%20155256.png)

*Additional secondary tabs/dialogs (`Learning Roadmap` tab, `Compare Side by Side` tab, and `Recruitment Status History` modal) do not have separate PNG captures in `screenshots/`.*

---

## 16. AI-Assisted Development Summary

- **Code0 (4 Review & Debugging Activities):** Audited in [InternTrack/CODE0_LOG.md](InternTrack/CODE0_LOG.md). Assisted with initial MongoDB SRV DNS debugging (Activity 1), initial `Application.js` schema validation review (Activity 2), REST API CRUD review (Activity 3), and a pre-submission technical review (Activity 4, leaving defensive error sanitization and `E11000` conflict guards alongside an incomplete test whose bugs were independently identified and resolved before submission).
- **Antigravity:** Collaborated on local-workspace architecture improvements, timezone-safe date utilities, React purity fixes, and implementing/verifying the Resume Compatibility Analyzer, Job Description Analyzer (with inferred skill promotion), Skill Intelligence & Learning Roadmap, Opportunity Ranking System, Kanban Pipeline & Atomic Status History, automated test suites (`54` backend + `8` frontend), security audit, and final documentation verification.
