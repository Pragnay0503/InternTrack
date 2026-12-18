const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const {
    analyzeJobDescription
} = require("../services/jobDescriptionAnalyzerService");
const { compareSkillSets } = require("../services/skillExtractorService");
const { createApp } = require("../app");
const ApplicationModel = require("../models/Application");
const ResumeAnalysisModel = require("../models/ResumeAnalysis");
const { createInMemoryModel } = require("./helpers/memoryStore");

async function startTestServer() {
    const Application = createInMemoryModel(ApplicationModel);
    const ResumeAnalysis = createInMemoryModel(ResumeAnalysisModel);
    const app = createApp({ Application, ResumeAnalysis });

    const server = await new Promise(resolve => {
        const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const { port } = server.address();
    return { server, baseUrl: `http://127.0.0.1:${port}` };
}

describe("Job Description Analyzer extraction logic", function() {
    it("extracts all structured fields from a complete internship description", function() {
        const jd = `
Company: NovaStack Systems
Role: Full Stack Developer Intern
Location: Bengaluru, India
Work Mode: Hybrid
Monthly Stipend: ₹20,000 - ₹30,000 per month
Duration: 6 months
Application Deadline: 2026-12-31
Apply at: https://novastack.example.com/careers/intern

Responsibilities:
- Build interactive dashboards in React and TypeScript
- Design REST APIs using Node.js, Express, and MongoDB

Requirements:
- Strong proficiency in JS, ReactJS, Node, Express.js, and MongoDB
- Good communication and problem solving skills
- Pursuing B.Tech in Computer Science (Pre-final year, 2027 batch)
- Minimum CGPA: 7.5/10

Preferred Qualifications:
- Familiarity with Docker, k8s, and GitHub Actions (CI/CD)

Selection Process:
Resume Shortlisting -> Online Assessment -> Technical Interview -> HR Interview
        `;

        const result = analyzeJobDescription(jd);

        assert.equal(result.company, "NovaStack Systems");
        assert.equal(result.role, "Full Stack Developer Intern");
        assert.equal(result.location, "Bengaluru, India");
        assert.equal(result.workMode, "Hybrid");
        assert.equal(result.duration, "6 months");
        assert.equal(result.stipend.type, "monthly");
        assert.equal(result.stipend.minMonthly, 20000);
        assert.equal(result.stipend.maxMonthly, 30000);
        assert.equal(result.deadline.status, "parsed");
        assert.equal(result.deadline.isoDate, "2026-12-31");
        assert.equal(
            result.applicationLink,
            "https://novastack.example.com/careers/intern"
        );
        assert.equal(result.minimumCgpaOrPercentage, "7.5/10 CGPA");
        assert.ok(result.educationalQualifications.includes("B.Tech"));
        assert.ok(
            result.educationalQualifications.includes("Computer Science")
        );
        assert.ok(result.eligibleAcademicYears.includes("Pre-final year"));
        assert.ok(result.eligibleAcademicYears.includes("2027 batch"));

        // Skill aliases normalized & deduplicated into required vs preferred vs soft
        assert.ok(result.requiredTechnicalSkills.includes("JavaScript"));
        assert.ok(result.requiredTechnicalSkills.includes("React"));
        assert.ok(result.requiredTechnicalSkills.includes("Node.js"));
        assert.ok(result.requiredTechnicalSkills.includes("MongoDB"));
        assert.ok(result.preferredTechnicalSkills.includes("Docker"));
        assert.ok(result.preferredTechnicalSkills.includes("Kubernetes"));
        assert.ok(result.preferredTechnicalSkills.includes("CI/CD"));
        assert.ok(!result.preferredTechnicalSkills.includes("React"));
        assert.ok(result.softSkills.includes("Communication"));
        assert.ok(result.softSkills.includes("Problem Solving"));
        assert.ok(result.inferredSkills.includes("TypeScript"));
        assert.ok(result.inferredSkills.includes("REST APIs"));
        assert.ok(!result.requiredTechnicalSkills.includes("TypeScript"));
        assert.ok(!result.requiredTechnicalSkills.includes("REST APIs"));

        assert.equal(result.selectionProcess.length, 4);
        assert.equal(result.responsibilities.length, 2);
        assert.deepEqual(result.missingFields, []);
    });

    it("handles incomplete descriptions without fabricating missing fields", function() {
        const incompleteJd =
            "Looking for a React developer intern. 100% remote work with 0-1 years of experience.";

        const result = analyzeJobDescription(incompleteJd);

        assert.equal(result.company, null);
        assert.equal(result.role, "React developer intern");
        assert.equal(result.workMode, "Remote");
        assert.equal(result.duration, null);
        assert.equal(result.minimumCgpaOrPercentage, null);
        assert.equal(result.location, null);
        assert.equal(result.stipend.type, "missing");
        assert.equal(result.deadline.status, "missing");
        assert.deepEqual(result.educationalQualifications, []);
        assert.deepEqual(result.eligibleAcademicYears, []);
        assert.deepEqual(result.requiredTechnicalSkills, []);
        assert.deepEqual(result.inferredSkills, ["React"]);
        assert.ok(result.missingFields.includes("Company name"));
        assert.ok(result.missingFields.includes("Minimum CGPA or percentage"));
        assert.ok(result.missingFields.includes("Monthly stipend"));
        assert.ok(result.missingFields.includes("Application deadline"));
    });

    it("distinguishes monthly stipends from annual salaries and parses k-notation ranges", function() {
        const annualOnly = analyzeJobDescription(
            "Role: Software Engineer Intern\nCompensation: 6 - 8 LPA CTC."
        );
        assert.equal(annualOnly.stipend.type, "annual_excluded");
        assert.equal(annualOnly.stipend.minMonthly, null);
        assert.ok(annualOnly.ambiguities.length > 0);

        const dollarAnnual = analyzeJobDescription(
            "Role: SWE Intern\nAnnual salary: $80,000/year."
        );
        assert.equal(dollarAnnual.stipend.type, "annual_excluded");
        assert.equal(dollarAnnual.stipend.minMonthly, null);

        const monthlyWithPpo = analyzeJobDescription(
            "Role: Backend Intern\nStipend: Rs. 15k - 25k / month (PPO CTC: 12 LPA)."
        );
        assert.equal(monthlyWithPpo.stipend.type, "monthly");
        assert.equal(monthlyWithPpo.stipend.minMonthly, 15000);
        assert.equal(monthlyWithPpo.stipend.maxMonthly, 25000);
        assert.match(monthlyWithPpo.stipend.note, /12 LPA/i);
    });

    it("identifies unambiguous vs ambiguous deadline dates", function() {
        const unambiguous = analyzeJobDescription(
            "Apply by: 25/12/2026 for Software Intern."
        );
        assert.equal(unambiguous.deadline.status, "parsed");
        assert.equal(unambiguous.deadline.isoDate, "2026-12-25");

        const ambiguousNumeric = analyzeJobDescription(
            "Last date to apply: 05/06/2026 for Data Intern."
        );
        assert.equal(ambiguousNumeric.deadline.status, "ambiguous");
        assert.equal(ambiguousNumeric.deadline.isoDate, null);
        assert.match(ambiguousNumeric.deadline.note, /DD\/MM\/YYYY/i);

        const noYear = analyzeJobDescription(
            "Application deadline: Dec 28 for UI Intern."
        );
        assert.equal(noYear.deadline.status, "ambiguous");
        assert.equal(noYear.deadline.isoDate, null);
    });

    it("computes separate required and preferred skill coverage for Resume Analyzer", function() {
        const jd = `
Required Skills:
- React, Node.js, MongoDB
Preferred Skills:
- Docker, TypeScript
        `;
        const resume = "Built REST APIs with React, Node, and Docker.";

        const comparison = compareSkillSets(resume, jd);
        assert.equal(comparison.skillClassificationAvailable, true);
        assert.equal(comparison.requiredSkillCoverage.score, 67);
        assert.deepEqual(
            comparison.requiredSkillCoverage.matched,
            ["React", "Node.js"]
        );
        assert.deepEqual(
            comparison.requiredSkillCoverage.missing,
            ["MongoDB"]
        );
        assert.equal(comparison.preferredSkillCoverage.score, 50);
        assert.deepEqual(
            comparison.preferredSkillCoverage.matched,
            ["Docker"]
        );
        assert.deepEqual(
            comparison.preferredSkillCoverage.missing,
            ["TypeScript"]
        );
    });

    it("parses Data Analyst JD with Statistics, en-dash rupee range, prose selection steps, and sentence periods cleanly", function() {
        const jd = `
Company: Sample Analytics Technologies
Role: Data Analyst Intern

Required Skills:
Python, SQL, Excel, Pandas and Statistics.

Preferred Skills:
Power BI, Tableau and Machine Learning.

Eligibility:
B.Tech Computer Science students.
Minimum CGPA: 7.0.

Monthly Stipend: ₹20,000–₹30,000.
Duration: 3 months.
Work Mode: Hybrid.
Location: Hyderabad.
Application Deadline: December 31, 2026.

Responsibilities:
- Clean and preprocess datasets.
- Perform exploratory data analysis.
- Develop interactive dashboards.
- Generate business intelligence reports.

Selection Process:
Online assessment followed by a technical interview.
        `;

        const result = analyzeJobDescription(jd);

        assert.equal(result.company, "Sample Analytics Technologies");
        assert.equal(result.role, "Data Analyst Intern");
        assert.ok(result.requiredTechnicalSkills.includes("Python"));
        assert.ok(result.requiredTechnicalSkills.includes("SQL"));
        assert.ok(result.requiredTechnicalSkills.includes("Excel"));
        assert.ok(result.requiredTechnicalSkills.includes("Pandas"));
        assert.ok(result.requiredTechnicalSkills.includes("Statistics"));
        assert.ok(!result.requiredTechnicalSkills.includes("Data Analysis"));
        assert.equal(result.requiredTechnicalSkills.length, 5);
        assert.deepEqual(result.preferredTechnicalSkills, [
            "Machine Learning",
            "Power BI",
            "Tableau"
        ]);
        assert.deepEqual(result.inferredSkills, ["Data Analysis"]);
        assert.deepEqual(result.educationalQualifications, [
            "B.Tech",
            "Computer Science"
        ]);
        assert.equal(result.minimumCgpaOrPercentage, "7 CGPA");
        assert.equal(result.stipend.type, "monthly");
        assert.equal(result.stipend.minMonthly, 20000);
        assert.equal(result.stipend.maxMonthly, 30000);
        assert.equal(result.duration, "3 months");
        assert.equal(result.workMode, "Hybrid");
        assert.equal(result.location, "Hyderabad");
        assert.equal(result.deadline.isoDate, "2026-12-31");
        assert.deepEqual(result.selectionProcess, [
            "Online assessment",
            "Technical interview"
        ]);
        assert.equal(result.responsibilities.length, 4);
    });

    it("keeps Sample Analytics Technologies inferred skills out of required coverage unless manually promoted", function() {
        const sampleJd = `
Company: Sample Analytics Technologies
Role: Data Analyst Intern

Required Skills:
Python, SQL, Excel, Pandas and Statistics.

Preferred Skills:
Power BI, Tableau and Machine Learning.

Eligibility:
B.Tech Computer Science students.
Minimum CGPA: 7.0.

Monthly Stipend: ₹20,000–₹30,000.
Duration: 3 months.
Work Mode: Hybrid.
Location: Hyderabad.
Application Deadline: December 31, 2026.

Responsibilities:
- Clean and preprocess datasets.
- Perform exploratory data analysis.
- Develop interactive dashboards.
- Generate business intelligence reports.

Selection Process:
Online assessment followed by a technical interview.
        `;

        const extracted = analyzeJobDescription(sampleJd);
        assert.deepEqual(extracted.inferredSkills, ["Data Analysis"]);

        const resumeMatchingAllRequired =
            "Skills: Python, SQL, Excel, Pandas, Statistics.";
        const baselineCoverage = compareSkillSets(
            resumeMatchingAllRequired,
            sampleJd
        );

        assert.equal(baselineCoverage.requiredSkillCoverage.total, 5);
        assert.equal(baselineCoverage.requiredSkillCoverage.score, 100);
        assert.equal(baselineCoverage.preferredSkillCoverage.total, 3);
        assert.equal(baselineCoverage.preferredSkillCoverage.score, 0);
        assert.equal(baselineCoverage.inferredSkillCoverage.total, 1);
        assert.deepEqual(baselineCoverage.inferredSkillCoverage.missing, [
            "Data Analysis"
        ]);
        assert.ok(!baselineCoverage.missingSkills.includes("Data Analysis"));

        const promotedCoverage = compareSkillSets(
            resumeMatchingAllRequired,
            sampleJd,
            {
                requiredSkillsOverride: [
                    ...extracted.requiredTechnicalSkills,
                    "Data Analysis"
                ],
                preferredSkillsOverride: extracted.preferredTechnicalSkills,
                inferredSkillsOverride: []
            }
        );

        assert.equal(promotedCoverage.requiredSkillCoverage.total, 6);
        assert.equal(promotedCoverage.requiredSkillCoverage.score, 83);
        assert.deepEqual(promotedCoverage.requiredSkillCoverage.missing, [
            "Data Analysis"
        ]);
        assert.equal(promotedCoverage.inferredSkillCoverage.total, 0);
    });
});

describe("Job Description Analyzer HTTP endpoints & application persistence", function() {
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

    it("rejects empty or oversized job descriptions with 400", async function() {
        const emptyRes = await fetch(`${baseUrl}/api/job-descriptions/analyze`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ jobDescription: "   " })
        });
        assert.equal(emptyRes.status, 400);

        const hugeRes = await fetch(`${baseUrl}/api/job-descriptions/analyze`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ jobDescription: "a".repeat(20001) })
        });
        assert.equal(hugeRes.status, 400);
    });

    it("analyzes a JD, creates an application, attaches to existing app, and feeds Resume Analyzer coverage", async function() {
        const jdText = `
Company: Orbit Labs
Role: Backend Intern
Work Mode: Remote
Stipend: ₹25,000/month
Requirements:
- Python, FastAPI, PostgreSQL
Preferred:
- Docker
        `;

        // 1. Analyze JD
        const analyzeRes = await fetch(
            `${baseUrl}/api/job-descriptions/analyze`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ jobDescription: jdText })
            }
        );
        assert.equal(analyzeRes.status, 200);
        const { extracted } = await analyzeRes.json();

        // 2. Create new application with structuredJobDetails
        const createRes = await fetch(`${baseUrl}/api/applications`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                company: extracted.company,
                role: extracted.role,
                stipend: extracted.stipend.minMonthly,
                workMode: extracted.workMode,
                jobDescription: jdText,
                structuredJobDetails: {
                    requiredTechnicalSkills: extracted.requiredTechnicalSkills,
                    preferredTechnicalSkills:
                        extracted.preferredTechnicalSkills,
                    softSkills: extracted.softSkills,
                    stipendText: extracted.stipend.formattedText
                }
            })
        });
        assert.equal(createRes.status, 201);
        const createdApp = await createRes.json();
        assert.deepEqual(
            createdApp.structuredJobDetails.requiredTechnicalSkills,
            ["Python", "FastAPI", "PostgreSQL"]
        );
        assert.deepEqual(
            createdApp.structuredJobDetails.preferredTechnicalSkills,
            ["Docker"]
        );

        // 3. Attach JD & structured details to an existing application
        const bareAppRes = await fetch(`${baseUrl}/api/applications`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                company: "Existing Co",
                role: "Intern"
            })
        });
        const bareApp = await bareAppRes.json();

        const attachRes = await fetch(
            `${baseUrl}/api/applications/${bareApp._id}`,
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    jobDescription: jdText,
                    stipend: 25000,
                    structuredJobDetails: {
                        requiredTechnicalSkills: ["Python", "FastAPI"],
                        preferredTechnicalSkills: ["Docker"],
                        inferredSkills: ["REST APIs"]
                    }
                })
            }
        );
        assert.equal(attachRes.status, 200);
        const updatedApp = await attachRes.json();
        assert.equal(updatedApp.stipend, 25000);
        assert.deepEqual(
            updatedApp.structuredJobDetails.requiredTechnicalSkills,
            ["Python", "FastAPI"]
        );
        assert.deepEqual(
            updatedApp.structuredJobDetails.inferredSkills,
            ["REST APIs"]
        );

        // 4. Resume Analyzer uses saved structured required/preferred/inferred classification
        const resumeRes = await fetch(
            `${baseUrl}/api/resume-analyzer/analyze`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    applicationId: updatedApp._id,
                    resumeText: "Experienced with Python and FastAPI APIs.",
                    save: true
                })
            }
        );
        assert.equal(resumeRes.status, 201);
        const { analysis } = await resumeRes.json();
        assert.equal(analysis.skillClassificationAvailable, true);
        assert.equal(analysis.requiredSkillCoverage.score, 100);
        assert.equal(analysis.preferredSkillCoverage.score, 0);
        assert.equal(analysis.inferredSkillCoverage.total, 1);
        assert.deepEqual(analysis.inferredSkillCoverage.missing, ["REST APIs"]);
    });
});
