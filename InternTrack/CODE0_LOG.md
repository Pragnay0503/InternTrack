# Code0 Development Log – InternTrack

This log records the four genuine Code0 review and debugging activities carried out during InternTrack's development, audited against actual Git commits (`b83c9a1` through `16a591d`), local uncommitted diffs, and independent test execution.

---

## Activity 1: MongoDB Connection Debugging

**Date:** 16 December 2026

**Git Evidence:** Commit `85f353d` (*Connect MongoDB Atlas and document Code0 debugging*)

### Problem & Objective
Establish a reliable connection between the Express.js backend and MongoDB Atlas using Mongoose after encountering:
`querySrv ECONNREFUSED`
Although environment variables loaded cleanly, the local network/DNS resolver failed to resolve the MongoDB SRV hostname.

### Actual Prompt Given to Code0
> Locate `InternTrack/backend/server.js`. Explain the code line by line and help me debug the MongoDB `querySrv ECONNREFUSED` error. Do not access my `.env` file.

### Code0 Recommendations
- Explained the existing `server.js` implementation line by line.
- Identified the DNS SRV lookup (`mongodb+srv://`) as the source of `querySrv ECONNREFUSED`.
- Discussed custom DNS workarounds and suggested testing DNS resolution.
- Recommended switching from an SRV connection string to a standard MongoDB Atlas connection string (`mongodb://`).

### Accepted Suggestions
- Replaced the `mongodb+srv://` string in the local git-ignored `.env` file with a standard MongoDB Atlas connection string.
- Removed the temporary custom DNS configuration from `InternTrack/backend/server.js` while keeping credentials isolated in environment variables.

### Rejected Suggestions & Reasons
- Rejected Linux-specific DNS commands and Docker-based DNS configurations because the development environment runs natively on Windows without Docker.

### Actual Implementation Changes
- Modified `InternTrack/backend/server.js` in commit `85f353d` to remove the DNS override and retain Mongoose error handling.
- Updated local `InternTrack/backend/.env` manually without printing or committing credentials.

### Independent Verification & Actual Outcome
- Ran `node server.js` locally and confirmed `MongoDB Connected Successfully` and server startup on port `5000`, followed by opening `http://localhost:5000`.
- **Outcome:** Resolved `querySrv ECONNREFUSED` cleanly; MongoDB Atlas connection remained stable in subsequent features.

---

## Activity 2: Mongoose Schema Validation Review

**Date:** 17 December 2026

**Git Evidence:** Commit `630fc87` (*Improve schema validation using Code0 review*)

### Problem & Objective
Review `InternTrack/backend/models/Application.js` to strengthen data integrity and catch invalid fields before saving records to MongoDB.

### Actual Prompt Given to Code0
> Review `InternTrack/backend/models/Application.js`. Explain the Mongoose schema and each validation rule. Identify missing validations, potential bugs and edge cases. Suggest simple improvements without unnecessarily increasing complexity.

### Code0 Recommendations
- Suggested integer-only validation for `stipend`, max string length caps (`company`, `role`, `notes`), non-empty whitespace guards for required strings, locking `appliedDate` against edits, adding compound unique constraints to reject duplicate company/role entries, and adding extra database indexes.

### Accepted Suggestions
- Added custom integer validation (`Number.isInteger`) on `stipend`.
- Added character limits (`company` / `role` max `100`, `notes` max `2000`) and validation error messages.

### Rejected Suggestions & Reasons
- **Extra whitespace-only string validator:** Rejected after independent verification proved Mongoose's built-in `required: true` + `trim: true` already rejects whitespace-only strings cleanly.
- **Immutable `appliedDate`:** Rejected intentionally so students can correct entry mistakes in historical application dates.
- **Compound unique `(company, role)` constraint:** Rejected intentionally because students legitimately apply to multiple roles or cohorts at the same company (the UI prompts for confirmation instead of hard-blocking).
- **Premature compound indexes:** Deferred for the single-user local dataset scale.

### Actual Implementation Changes
- Updated `InternTrack/backend/models/Application.js` in commit `630fc87`.

### Independent Verification & Actual Outcome
- Independent verification tested valid applications, whitespace-only `company` names (disproving Code0's extra whitespace-validator claim), fractional stipends, and invalid status enums, switching from `validateSync()` to asynchronous `doc.validate()` when deprecation behavior was observed (automated coverage later formalized in `InternTrack/backend/tests/application.model.test.js`).
- **Outcome:** Strengthened schema validation without over-constraining intentional user workflows.

---

## Activity 3: REST API Review

**Date:** 17 December 2026

**Git Evidence:** Commit `fcf90ba` (*Implement CRUD APIs with validation and error handling*)

### Problem & Objective
Review REST API CRUD routes for `InternTrack` applications, checking input validation, invalid MongoDB ObjectId handling, error sanitization, CORS restriction, JSON payload size limits, and empty `PUT` update handling.

### Actual Prompt Given to Code0
Not preserved verbatim in archival logs (preceded commit `fcf90ba`).

### Code0 Recommendations
- Validate `mongoose.isValidObjectId(req.params.id)` cleanly before querying MongoDB (`400` instead of casting exceptions).
- Reject empty `PUT` request bodies (`400`) when no permitted updatable fields are provided.
- Whitelist allowed request body fields rather than passing raw `req.body` into `.create()` or updates.
- Restrict CORS origin instead of wildcard `*`, cap Express JSON payload size, and avoid returning raw stack traces on `500` responses.
- Also noted authentication and pagination considerations for production web APIs.

### Accepted Suggestions
- Added `mongoose.isValidObjectId` checks, body field whitelisting (`getApplicationData`), empty update guards (`No valid fields provided for update`), explicit `404` checks, configured origin-restricted CORS, and bounded Express JSON limits (`250kb` in `app.js`).

### Rejected Suggestions & Reasons
- **Mandatory user authentication / JWT routes:** Intentionally omitted later when finalizing InternTrack as a local, `127.0.0.1`-bound single-user workspace (would be required prior to public hosting).
- **Cursor/page pagination on `GET /api/applications`:** Rejected because Dashboard, Skill Intelligence analytics, and Opportunity Ranking rely on inspecting all saved applications across the local workspace.

### Actual Implementation Changes
- Implemented initial CRUD validation and error handling across `InternTrack/backend/routes/applicationRoutes.js` and `InternTrack/backend/server.js` in commit `fcf90ba` (subsequently modularized into `InternTrack/backend/app.js` and `InternTrack/backend/controllers/applicationController.js` in commit `16a591d`).

### Independent Verification & Actual Outcome
- Verified CRUD routes (`POST`, `GET`, `PUT`, `DELETE`), invalid ID `400`s, `404` missing records, `400` empty update payloads, and `CORS_ORIGIN` normalization in automated API tests (`resumeAnalyzerApi.test.js`, `application.model.test.js`).
- **Outcome:** Established consistent HTTP validation and clean JSON error contracts.

---

## Activity 4: Comprehensive Technical Review & Interrupted Execution Pass

**Date:** 18 December 2026

**Git Evidence:** Uncommitted local changes observed after commit `16a591d` in `InternTrack/backend/controllers/applicationController.js`, `InternTrack/backend/server.js`, `InternTrack/CODE0_LOG.md`, and untracked `InternTrack/backend/tests/duplicate-key.test.js`.

### Problem & Objective
Conduct a pre-submission review of the completed InternTrack MERN codebase (`Dashboard`, `Applications`, `Pipeline`, `Job Description Analyzer`, `Resume Compatibility Analyzer`, `Skill Intelligence`, and `Opportunity Ranking`) for reliability, security, schema/API edge cases, and test stability.

### Actual Prompt Given to Code0
Not preserved verbatim in the repository (consisted of an initial analysis-only review followed by an interrupted execution pass before reaching OpenRouter usage limits).

### Code0 Recommendations
1. **Analysis-Only Pass:** Listed Critical/High items (authentication, duplicate-key `E11000` handling, stipend filtering, Kanban atomicity, status validation), Medium items (immutable `appliedDate`, CORS tightening, unique index, integer stipend checks), and Low refinements (pagination, validators, extra tests).
2. **Subsequent Interrupted Execution Pass:** Attempted to add duplicate-key `E11000` handling, credential sanitization in `console.error`, an explicit `MONGO_URI` startup guard, and a `duplicate-key.test.js` test suite before halting cleanly.

### Accepted Suggestions
- **Error log credential sanitization (`sanitizeErrorMessage` in `applicationController.js`):** Masks `mongodb://`, `mongodb+srv://`, and `MONGO_URI=` tokens before writing controller error logs.
- **MongoDB duplicate-key `409 Conflict` guard (`E11000`/`E11001` in `applicationController.js`):** Prevents unhandled `500` errors if any unique index (such as singleton `SkillProfile`, `RankingPreferences`, or `LearningProgress`) raises a duplicate-key exception.
- **Startup `MONGO_URI` presence guard (`server.js`):** Exits early with a clear non-secret message if `MONGO_URI` is missing rather than attempting a malformed connection (indentation cleaned up independently).

### Rejected Suggestions & Reasons
- **Recommendations addressing already-implemented safeguards:** Kanban atomic conditional updates (`findOneAndUpdate` locking `_id` + `status` with `$set` + `$push`), status enum validation (`STATUS_VALUES` checked explicitly and in schema), integer stipend validator (`Number.isInteger`), `CORS_ORIGIN` env configuration (`app.js`), and stipend range floor checks were **already implemented and tested** in commit `16a591d`.
- **Architectural / intentional scope items:** Authentication/JWT, immutable `appliedDate`, unique `(company, role)` index on `Application`, and pagination were rejected cleanly to preserve InternTrack's intentional local single-user design decisions.
- **Unfinished `duplicate-key.test.js` bugs (identified & fixed independently):** Code0's draft assigned `server = started.server` where `app.listen` resolved with the `http.Server` directly (`started.server === undefined`), leaving test servers unclosed/hanging in `afterEach`, throwing on `.address().port`, leaving an unused `mongoose` import, containing a string typo, and wrongly expecting unique `(company, role)` rejection. Rewrote `duplicate-key.test.js` cleanly to close servers properly, verify intentional non-uniqueness on `Application`, verify mocked `E11000` `409` handling, and assert credential scrubbing in `500` logs.

### Actual Implementation Changes
- Retained audited `sanitizeErrorMessage` and `11000`/`11001` `409` handling in `InternTrack/backend/controllers/applicationController.js`.
- Cleaned indentation on the `MONGO_URI` startup guard in `InternTrack/backend/server.js`.
- Fixed `InternTrack/backend/tests/duplicate-key.test.js` so all tests execute cleanly without hanging.

### Independent Verification & Actual Outcome
- Ran `node --check` on all backend `.js` files, executed `npm test` (`54/54` passing across `14` test suites with clean teardown), ran frontend `oxlint` (`0` errors/warnings across `35` files), `vite build` (`52` modules), and frontend unit tests (`8/8` passing across `3` suites).
- **Outcome:** Defensive credential masking and `E11000` `409` error safety were kept cleanly, inaccurate review findings were filtered out, and Code0's broken `duplicate-key.test.js` hang was eliminated.

---

## AI & Contributor Attribution Summary

| Contributor / Tool | Actual Observed Contributions in Repository |
| --- | --- |
| **Student Author (`Pragnay0503`)** | Directed product requirements, evaluated/filtered AI recommendations, configured local `.env` / MongoDB Atlas, performed manual verifications, and created repository commits (`b83c9a1`–`16a591d`). |
| **Code0** | Assisted with MongoDB SRV DNS debugging (Activity 1), initial `Application.js` validation suggestions (Activity 2), CRUD validation/error review (Activity 3), and final technical review + partial defensive error/test edits audited in Activity 4. |
| **Antigravity** | Implemented and verified the major MERN features committed in `16a591d` and finalized assessment prep: timezone-safe `dateUtils`, React purity fixes, single-user security refactoring, Resume Compatibility Analyzer, Job Description Analyzer (with inferred skill promotion), Skill Intelligence & Learning Roadmap, Opportunity Ranking System, Kanban Recruitment Pipeline & Atomic Status History, full automated test suites (`54` backend + `8` frontend), security scanning, `CODE0_LOG.md`, `README.md`, and screenshot documentation. |
| **Other Tools (ChatGPT / Codex)** | No separate commits or artifacts in Git history are attributed exclusively to ChatGPT or Codex. |
