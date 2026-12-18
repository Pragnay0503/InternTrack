const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../app");
const ApplicationModel = require("../models/Application");
const ResumeAnalysisModel = require("../models/ResumeAnalysis");
const { createInMemoryModel } = require("./helpers/memoryStore");
const {
    createTextPdfBuffer,
    createScannedPdfBuffer
} = require("./helpers/pdfFixtures");
const { MAX_PDF_BYTES } = require("../services/pdfExtractionService");

async function startTestServer() {
    const Application = createInMemoryModel(ApplicationModel);
    const ResumeAnalysis = createInMemoryModel(ResumeAnalysisModel);

    // Seed a legacy pre-existing record without jobDescription to mirror existing DB records
    await Application.create({
        company: "Legacy Corp",
        role: "Software Intern",
        stipend: 10000,
        status: "Applied"
    });

    const app = createApp({
        Application,
        ResumeAnalysis
    });

    const server = await new Promise(function(resolve) {
        const s = app.listen(0, "127.0.0.1", function() {
            resolve(s);
        });
    });

    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    return { server, baseUrl };
}

describe("Single-user Applications & Resume Analyzer HTTP API", function() {
    let server;
    let baseUrl;

    beforeEach(async function() {
        const started = await startTestServer();
        server = started.server;
        baseUrl = started.baseUrl;
    });

    afterEach(async function() {
        if (server) {
            await new Promise(resolve => server.close(resolve));
        }
    });

    it("provides direct unauthenticated access and preserves existing application records", async function() {
        const listRes = await fetch(`${baseUrl}/api/applications`);
        assert.equal(listRes.status, 200);
        const apps = await listRes.json();
        assert.equal(apps.length, 1);
        assert.equal(apps[0].company, "Legacy Corp");

        // Legacy application has no saved job description yet -> prompts cleanly
        const missingJdRes = await fetch(`${baseUrl}/api/resume-analyzer/analyze`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                applicationId: apps[0]._id,
                resumeText: "Built APIs with Node.js and Express.",
                save: false
            })
        });
        assert.equal(missingJdRes.status, 400);
        const missingJdErr = await missingJdRes.json();
        assert.match(missingJdErr.message, /no saved job description/i);

        // Unknown API routes return structured JSON 404 for easier diagnosis
        const authRes = await fetch(`${baseUrl}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "a@b.com", password: "password" })
        });
        assert.equal(authRes.status, 404);
        const authBody = await authRes.json();
        assert.match(authBody.message, /API route not found: POST \/api\/auth\/login/);
    });

    it("supports application CRUD, PDF upload, privacy defaults, opt-in text storage, snapshot stability, comparison, and deletion", async function() {
        const originalJd =
            "Seeking Backend Intern with Node.js, Express, MongoDB, Docker, and Git.";

        const createRes = await fetch(`${baseUrl}/api/applications`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                company: "TechCorp",
                role: "Backend Intern",
                stipend: 20000,
                jobDescription: originalJd
            })
        });
        assert.equal(createRes.status, 201);
        const app = await createRes.json();

        // 1. Save PDF analysis with default privacy (saveResumeText omitted -> false)
        const pdfV1 = createTextPdfBuffer(
            "Student Resume: Built projects using Node.js, Express, and Git."
        );
        const form1 = new FormData();
        form1.append("applicationId", app._id);
        form1.append("save", "true");
        form1.append(
            "resumePdf",
            new Blob([pdfV1], { type: "application/pdf" }),
            "resume-v1.pdf"
        );

        const res1 = await fetch(`${baseUrl}/api/resume-analyzer/analyze`, {
            method: "POST",
            body: form1
        });
        assert.equal(res1.status, 201);
        const body1 = await res1.json();

        assert.equal(body1.saved, true);
        assert.equal(body1.analysis.resumeTextSaved, false);
        assert.equal(body1.analysis.resumeText, null);
        assert.equal(body1.analysis.jobDescriptionSnapshot, originalJd);
        assert.equal(body1.analysis.skillMatchScore, 60);
        assert.ok(body1.analysis.missingSkills.includes("MongoDB"));
        assert.ok(body1.analysis.missingSkills.includes("Docker"));

        // Edit the application's job description later; saved analysis snapshot stays unchanged
        const editRes = await fetch(`${baseUrl}/api/applications/${app._id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                jobDescription: "Completely different JD requiring Go and Rust."
            })
        });
        assert.equal(editRes.status, 200);

        // 2. Save revised resume with explicit opt-in and original JD snapshot
        const res2 = await fetch(`${baseUrl}/api/resume-analyzer/analyze`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                applicationId: app._id,
                jobDescription: originalJd,
                resumeLabel: "Resume v2",
                resumeText:
                    "Student Resume: Built projects using Node.js, Express, MongoDB, Docker, and Git.",
                save: true,
                saveResumeText: true
            })
        });
        assert.equal(res2.status, 201);
        const body2 = await res2.json();
        assert.equal(body2.analysis.resumeTextSaved, true);
        assert.match(body2.analysis.resumeText, /MongoDB/);
        assert.equal(body2.analysis.skillMatchScore, 100);

        // Compare baseline v1 vs revised v2
        const compareRes = await fetch(
            `${baseUrl}/api/resume-analyzer/compare?baselineId=${body1.analysis._id}&revisedId=${body2.analysis._id}`
        );
        assert.equal(compareRes.status, 200);
        const comparison = await compareRes.json();
        assert.equal(comparison.skillMatchDelta, 40);
        assert.deepEqual(
            comparison.skillsGained.sort(),
            ["Docker", "MongoDB"]
        );
        assert.deepEqual(comparison.skillsLost, []);

        // List and view analysis
        const listRes = await fetch(`${baseUrl}/api/resume-analyzer/analyses`);
        assert.equal(listRes.status, 200);
        const list = await listRes.json();
        assert.equal(list.length, 2);

        const viewRes = await fetch(
            `${baseUrl}/api/resume-analyzer/analyses/${body1.analysis._id}`
        );
        assert.equal(viewRes.status, 200);

        // Delete analysis
        const delRes = await fetch(
            `${baseUrl}/api/resume-analyzer/analyses/${body1.analysis._id}`,
            { method: "DELETE" }
        );
        assert.equal(delRes.status, 200);

        const afterDelRes = await fetch(
            `${baseUrl}/api/resume-analyzer/analyses/${body1.analysis._id}`
        );
        assert.equal(afterDelRes.status, 404);
    });

    it("rejects oversized, scanned, and spoofed PDF uploads at the HTTP boundary", async function() {
        const jd = "Looking for JavaScript and React intern.";

        // Oversized (> 5 MB)
        const bigForm = new FormData();
        bigForm.append("jobDescription", jd);
        bigForm.append(
            "resumePdf",
            new Blob([Buffer.alloc(MAX_PDF_BYTES + 100, 0x41)], {
                type: "application/pdf"
            }),
            "too-big.pdf"
        );
        const bigRes = await fetch(`${baseUrl}/api/resume-analyzer/analyze`, {
            method: "POST",
            body: bigForm
        });
        assert.equal(bigRes.status, 413);

        // Scanned PDF (no extractable text)
        const scannedForm = new FormData();
        scannedForm.append("jobDescription", jd);
        scannedForm.append(
            "resumePdf",
            new Blob([createScannedPdfBuffer()], { type: "application/pdf" }),
            "scanned.pdf"
        );
        const scannedRes = await fetch(
            `${baseUrl}/api/resume-analyzer/analyze`,
            {
                method: "POST",
                body: scannedForm
            }
        );
        assert.equal(scannedRes.status, 400);
        const scannedBody = await scannedRes.json();
        assert.match(scannedBody.message, /scanned|No extractable text/i);

        // Spoofed extension (.pdf name, plain text bytes)
        const spoofForm = new FormData();
        spoofForm.append("jobDescription", jd);
        spoofForm.append(
            "resumePdf",
            new Blob([Buffer.from("Not actually a PDF", "utf8")], {
                type: "application/pdf"
            }),
            "fake.pdf"
        );
        const spoofRes = await fetch(`${baseUrl}/api/resume-analyzer/analyze`, {
            method: "POST",
            body: spoofForm
        });
        assert.equal(spoofRes.status, 400);
    });
});
