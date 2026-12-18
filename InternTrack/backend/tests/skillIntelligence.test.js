const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const {
    normalizeSkillName,
    deduplicateSkills,
    inferSkillCategory
} = require("../services/skillExtractorService");
const {
    analyzeSkillGaps,
    computeApplicationSkillCompatibility
} = require("../services/skillGapService");
const { buildLearningRoadmap } = require("../services/learningRoadmapService");
const { createApp } = require("../app");
const ApplicationModel = require("../models/Application");
const ResumeAnalysisModel = require("../models/ResumeAnalysis");
const SkillProfileModel = require("../models/SkillProfile");
const LearningProgressModel = require("../models/LearningProgress");
const { createInMemoryModel } = require("./helpers/memoryStore");

async function startTestServer() {
    const Application = createInMemoryModel(ApplicationModel);
    const ResumeAnalysis = createInMemoryModel(ResumeAnalysisModel);
    const SkillProfile = createInMemoryModel(SkillProfileModel);
    const LearningProgress = createInMemoryModel(LearningProgressModel);

    const app = createApp({
        Application,
        ResumeAnalysis,
        SkillProfile,
        LearningProgress
    });

    const server = await new Promise(resolve => {
        const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });

    return {
        server,
        baseUrl: `http://127.0.0.1:${server.address().port}`,
        models: { Application, ResumeAnalysis, SkillProfile, LearningProgress }
    };
}

describe("Skill Intelligence — Verification Dataset & Gap Analytics", function() {
    it("matches exact expected coverage and demand metrics for the 3-internship dataset", function() {
        const applications = [
            {
                _id: "app-a",
                company: "Alpha Insights",
                role: "Data Analyst",
                platform: "LinkedIn",
                status: "Applied",
                priority: "Medium",
                jobDescription:
                    "Required Skills: Python, SQL, Excel.\nPreferred Skills: Power BI."
            },
            {
                _id: "app-b",
                company: "Beta Science",
                role: "Data Science",
                platform: "Unstop",
                status: "Shortlisted",
                priority: "High",
                jobDescription:
                    "Required Skills: Python, Pandas, Statistics.\nPreferred Skills: Machine Learning."
            },
            {
                _id: "app-c",
                company: "Gamma Corp",
                role: "Business Analyst",
                platform: "LinkedIn",
                status: "Interview",
                priority: "Medium",
                jobDescription:
                    "Required Skills: SQL, Excel, Power BI.\nPreferred Skills: Tableau."
            }
        ];

        const profileSkills = [
            { name: "Python" },
            { name: "SQL" },
            { name: "Excel" }
        ];

        const result = analyzeSkillGaps({ applications, profileSkills });

        assert.equal(result.summary.internshipsAnalyzed, 3);
        assert.equal(result.summary.excludedInternshipsCount, 0);
        assert.equal(result.summary.uniqueRequiredCount, 6);
        assert.equal(result.summary.matchingRequiredCount, 3);
        assert.equal(result.summary.missingRequiredCount, 3);
        assert.equal(result.summary.requiredSkillCoverage, 50);

        const missingNames = result.gaps.missingRequired.map(s => s.name);
        assert.deepEqual(missingNames.sort(), [
            "Pandas",
            "Power BI",
            "Statistics"
        ]);

        const byName = new Map(
            result.allTrackedSkills.map(item => [item.name, item])
        );
        assert.equal(byName.get("Python").requiredDemandPercent, 67);
        assert.equal(byName.get("SQL").requiredDemandPercent, 67);
        assert.equal(byName.get("Excel").requiredDemandPercent, 67);
        assert.equal(byName.get("Pandas").requiredDemandPercent, 33);
        assert.equal(byName.get("Statistics").requiredDemandPercent, 33);
        assert.equal(byName.get("Power BI").requiredDemandPercent, 33);
        assert.equal(byName.get("Power BI").preferredDemandPercent, 33);
        assert.equal(byName.get("Power BI").overallDemandPercent, 67);
    });

    it("handles empty datasets, missing job descriptions, empty skill profiles, and zero denominators", function() {
        const emptyResult = analyzeSkillGaps({
            applications: [],
            profileSkills: []
        });
        assert.equal(emptyResult.summary.internshipsAnalyzed, 0);
        assert.equal(emptyResult.summary.requiredSkillCoverage, null);
        assert.equal(emptyResult.summary.preferredSkillCoverage, null);

        // Applications missing job descriptions are excluded; zero-required returns unavailable (null), not 0%
        const partialApps = [
            {
                _id: "missing-jd",
                company: "No JD Co",
                role: "Intern",
                jobDescription: ""
            },
            {
                _id: "preferred-only",
                company: "Preferred Only Co",
                role: "Data Intern",
                jobDescription: "Preferred Skills: Docker, Power BI."
            }
        ];

        const res = analyzeSkillGaps({
            applications: partialApps,
            profileSkills: []
        });

        assert.equal(res.summary.totalApplications, 2);
        assert.equal(res.summary.internshipsAnalyzed, 1);
        assert.equal(res.summary.excludedInternshipsCount, 1);
        assert.equal(res.excludedApplications[0]._id, "missing-jd");
        assert.equal(res.summary.uniqueRequiredCount, 0);
        assert.equal(res.summary.requiredSkillCoverage, null);
        assert.equal(res.summary.uniquePreferredCount, 2);
        assert.equal(res.summary.preferredSkillCoverage, 0);
    });

    it("normalizes aliases, deduplicates per internship, supports custom skills, and exposes compatibility helper", function() {
        assert.equal(normalizeSkillName("js"), "JavaScript");
        assert.equal(normalizeSkillName("nodejs"), "Node.js");
        assert.equal(normalizeSkillName("c"), "C");
        assert.equal(normalizeSkillName("Snowflake"), "Snowflake");
        assert.equal(
            inferSkillCategory("Snowflake"),
            "Data Analytics"
        );
        assert.deepEqual(
            deduplicateSkills(["JS", "javascript", "Terraform", "terraform"]),
            ["JavaScript", "Terraform"]
        );

        const appWithCustomAndDupes = {
            _id: "custom-app",
            company: "CloudScale",
            role: "Platform Intern",
            structuredJobDetails: {
                analyzedAt: new Date().toISOString(),
                requiredTechnicalSkills: [
                    "js",
                    "JavaScript",
                    "Terraform",
                    "Node"
                ],
                preferredTechnicalSkills: ["Terraform", "Docker"],
                inferredSkills: ["Python"],
                softSkills: ["Communication"]
            }
        };

        const result = analyzeSkillGaps({
            applications: [appWithCustomAndDupes],
            profileSkills: [
                { name: "javascript", category: "Programming Languages" },
                { name: "Terraform", category: "DevOps" }
            ]
        });

        // Required > Preferred precedence ensures Terraform is only counted once & in required
        assert.equal(result.summary.uniqueRequiredCount, 3);
        assert.equal(result.summary.matchingRequiredCount, 2);
        assert.equal(result.summary.missingRequiredCount, 1);
        assert.equal(result.gaps.missingRequired[0].name, "Node.js");
        assert.equal(result.summary.uniquePreferredCount, 1);
        assert.equal(result.gaps.missingPreferred[0].name, "Docker");
        assert.equal(result.softSkills.totalUnique, 1);
        assert.equal(result.summary.requiredSkillCoverage, 67);

        const compat = computeApplicationSkillCompatibility(
            appWithCustomAndDupes,
            ["JavaScript", "Terraform"]
        );
        assert.equal(compat.requiredScore, 67);
        assert.deepEqual(compat.missingRequired, ["Node.js"]);
    });

    it("regression: never lets inferred skills reduce mandatory skill coverage unless manually promoted", function() {
        const jd = `
Company: Analytics Labs
Role: Data Analyst Intern
Required Skills:
Python, SQL
Responsibilities:
- Perform exploratory data analysis and build analytical models.
        `;

        const baseline = analyzeSkillGaps({
            applications: [
                {
                    _id: "app-inf",
                    company: "Analytics Labs",
                    role: "Data Analyst Intern",
                    jobDescription: jd
                }
            ],
            profileSkills: [{ name: "Python" }, { name: "SQL" }]
        });

        assert.equal(baseline.summary.requiredSkillCoverage, 100);
        assert.equal(baseline.summary.missingRequiredCount, 0);
        assert.ok(
            baseline.gaps.inferredInformational.some(
                s => s.name === "Data Analysis"
            )
        );

        // Now user promotes "Data Analysis" manually in reviewed structuredJobDetails
        const promoted = analyzeSkillGaps({
            applications: [
                {
                    _id: "app-inf",
                    company: "Analytics Labs",
                    role: "Data Analyst Intern",
                    jobDescription: jd,
                    structuredJobDetails: {
                        analyzedAt: new Date().toISOString(),
                        requiredTechnicalSkills: [
                            "Python",
                            "SQL",
                            "Data Analysis"
                        ],
                        preferredTechnicalSkills: [],
                        inferredSkills: [],
                        softSkills: []
                    }
                }
            ],
            profileSkills: [{ name: "Python" }, { name: "SQL" }]
        });

        assert.equal(promoted.summary.uniqueRequiredCount, 3);
        assert.equal(promoted.summary.requiredSkillCoverage, 67);
        assert.deepEqual(
            promoted.gaps.missingRequired.map(s => s.name),
            ["Data Analysis"]
        );
    });

    it("filters by role, platform, status, and excluding Rejected/Selected and prioritizes roadmap transparently", function() {
        const apps = [
            {
                _id: "app-1",
                company: "DataCo",
                role: "Data Analyst",
                platform: "LinkedIn",
                status: "Applied",
                priority: "Medium",
                jobDescription: "Required Skills: Python, SQL.\nPreferred: Tableau."
            },
            {
                _id: "app-2",
                company: "MLCo",
                role: "ML Intern",
                platform: "Unstop",
                status: "Rejected",
                priority: "High",
                jobDescription:
                    "Required Skills: PyTorch, TensorFlow.\nPreferred: Docker.\nResponsibilities: Deep Learning research."
            },
            {
                _id: "app-3",
                company: "DataHub",
                role: "Data Analyst",
                platform: "LinkedIn",
                status: "Shortlisted",
                priority: "High",
                jobDescription:
                    "Required Skills: SQL, Power BI.\nPreferred: Python, Docker."
            }
        ];

        const roleFiltered = analyzeSkillGaps({
            applications: apps,
            profileSkills: [{ name: "SQL" }],
            filters: {
                role: "Data Analyst",
                platform: "LinkedIn",
                excludeRejectedAndSelected: true
            }
        });

        assert.equal(roleFiltered.summary.internshipsAnalyzed, 2);
        assert.equal(roleFiltered.summary.isFilteredSubset, true);
        assert.equal(roleFiltered.summary.uniqueRequiredCount, 3);
        assert.equal(roleFiltered.summary.requiredSkillCoverage, 33);

        // Roadmap prioritizes explicitly Required before Preferred before Inferred, plus targetRole & priority boost
        const fullGap = analyzeSkillGaps({
            applications: apps,
            profileSkills: [{ name: "SQL" }]
        });
        const roadmap = buildLearningRoadmap({
            skillGapResult: fullGap,
            profileSkills: [{ name: "SQL" }],
            learningProgressDocs: [],
            targetRole: "Data Analyst"
        });

        const firstFour = roadmap.items.slice(0, 4);
        assert.ok(firstFour.every(item => item.requirementTier === "Required"));
        // Python & Power BI tie on requiredCount (1), but Power BI is High priority in app-3 + targetRole Match, Python also appears in preferred
        const dockerIdx = roadmap.items.findIndex(i => i.skillName === "Docker");
        const dlIdx = roadmap.items.findIndex(
            i => i.skillName === "Deep Learning"
        );
        assert.ok(dockerIdx < dlIdx, "Preferred should rank above Inferred");
        assert.ok(roadmap.items[0].learningTopics.length > 0);
        assert.ok(roadmap.items[0].practiceExercises.length > 0);
        assert.ok(roadmap.items[0].miniProject.length > 0);
    });
});

describe("Skill Intelligence HTTP API & MongoDB-compatible persistence", function() {
    let server;
    let baseUrl;
    let models;

    beforeEach(async function() {
        const started = await startTestServer();
        server = started.server;
        baseUrl = started.baseUrl;
        models = started.models;
    });

    afterEach(async function() {
        if (server) {
            await new Promise(resolve => server.close(resolve));
        }
    });

    it("persists personal skill profile, prevents duplicates, validates requests, and preserves legacy compatibility", async function() {
        // Legacy application with plain JD text (no structuredJobDetails)
        await models.Application.create({
            company: "Legacy Co",
            role: "Backend Intern",
            jobDescription: "Required Skills: Python, FastAPI.\nPreferred Skills: Docker."
        });

        // Manual skill add normalizes aliases
        const addRes = await fetch(
            `${baseUrl}/api/skill-intelligence/profile/skills`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: "py", proficiency: "Intermediate" })
            }
        );
        assert.equal(addRes.status, 200);
        const added = await addRes.json();
        assert.equal(added.skill.name, "Python");
        assert.equal(added.profile.skills.length, 1);

        // Adding alias "Python" updates in place without duplicating
        const dupRes = await fetch(
            `${baseUrl}/api/skill-intelligence/profile/skills`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: "Python",
                    proficiency: "Advanced"
                })
            }
        );
        assert.equal(dupRes.status, 200);
        const dupBody = await dupRes.json();
        assert.equal(dupBody.alreadyExisted, true);
        assert.equal(dupBody.profile.skills.length, 1);
        assert.equal(dupBody.profile.skills[0].proficiency, "Advanced");

        // Reject invalid payloads cleanly
        const invalidRes = await fetch(
            `${baseUrl}/api/skill-intelligence/profile/skills`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: "   " })
            }
        );
        assert.equal(invalidRes.status, 400);

        const analyticsRes = await fetch(
            `${baseUrl}/api/skill-intelligence/analytics`
        );
        assert.equal(analyticsRes.status, 200);
        const analyticsData = await analyticsRes.json();
        assert.equal(analyticsData.skillGap.summary.requiredSkillCoverage, 50);

        // Remove skill & verify automatic recalculation + 404 when deleted again
        const delRes = await fetch(
            `${baseUrl}/api/skill-intelligence/profile/skills/Python`,
            { method: "DELETE" }
        );
        assert.equal(delRes.status, 200);

        const delAgainRes = await fetch(
            `${baseUrl}/api/skill-intelligence/profile/skills/Python`,
            { method: "DELETE" }
        );
        assert.equal(delAgainRes.status, 404);

        const afterDelAnalytics = await (
            await fetch(`${baseUrl}/api/skill-intelligence/analytics`)
        ).json();
        assert.equal(afterDelAnalytics.skillGap.summary.requiredSkillCoverage, 0);
    });

    it("supports reviewed resume skill import without assuming proficiency and persists learning progress without auto-adding completed skills", async function() {
        const app = await models.Application.create({
            company: "DataWorks",
            role: "Data Intern",
            jobDescription: "Required Skills: Python, SQL, Pandas."
        });

        await models.ResumeAnalysis.create({
            application: app._id,
            applicationSnapshot: { company: "DataWorks", role: "Data Intern" },
            sourceType: "text",
            jobDescriptionSnapshot: app.jobDescription,
            documentSimilarityScore: 50,
            resumeSkills: ["Python", "Docker"]
        });

        const candRes = await fetch(
            `${baseUrl}/api/skill-intelligence/resume-import-candidates`
        );
        assert.equal(candRes.status, 200);
        const candData = await candRes.json();
        assert.equal(candData.candidates.length, 2);

        // Confirm import of Python ONLY (Docker not confirmed); proficiency remains Not specified
        const importRes = await fetch(
            `${baseUrl}/api/skill-intelligence/profile/import-resume`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    skills: [{ name: "Python" }]
                })
            }
        );
        assert.equal(importRes.status, 200);
        const importBody = await importRes.json();
        assert.equal(importBody.importedCount, 1);
        assert.equal(importBody.profile.skills[0].proficiency, "Not specified");
        assert.equal(importBody.profile.skills[0].source, "resume_import");

        // Mark SQL Completed in learning progress -> must NOT auto-add SQL to Personal Skill Profile
        const progRes = await fetch(
            `${baseUrl}/api/skill-intelligence/roadmap/progress`,
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    skillName: "SQL",
                    status: "Completed",
                    notes: "Practiced JOINs and CTEs"
                })
            }
        );
        assert.equal(progRes.status, 200);
        const progBody = await progRes.json();
        assert.equal(progBody.needsProfileConfirmation, true);

        const profileCheck = await (
            await fetch(`${baseUrl}/api/skill-intelligence/profile`)
        ).json();
        assert.ok(
            !profileCheck.profile.skills.some(s => s.name === "SQL"),
            "Completed roadmap skill must not be auto-added to SkillProfile"
        );

        // Invalid learning status returns 400
        const badProgRes = await fetch(
            `${baseUrl}/api/skill-intelligence/roadmap/progress`,
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    skillName: "SQL",
                    status: "InvalidStatus"
                })
            }
        );
        assert.equal(badProgRes.status, 400);

        // Progress stays preserved across filter changes and recalculations
        const filteredRoadmapRes = await (
            await fetch(
                `${baseUrl}/api/skill-intelligence/roadmap?status=Applied`
            )
        ).json();
        const sqlItem = filteredRoadmapRes.roadmap.items.find(
            i => i.skillName === "SQL"
        );
        assert.equal(sqlItem.progress.status, "Completed");
        assert.equal(sqlItem.progress.notes, "Practiced JOINs and CTEs");
        assert.equal(sqlItem.progress.needsProfileConfirmation, true);

        // Explicit user confirmation adds SQL to SkillProfile
        await fetch(`${baseUrl}/api/skill-intelligence/profile/skills`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: "SQL",
                proficiency: "Beginner",
                source: "learning_confirmed",
                markConfirmedLearning: true
            })
        });

        const updatedAnalytics = await (
            await fetch(`${baseUrl}/api/skill-intelligence/analytics`)
        ).json();
        assert.equal(updatedAnalytics.skillGap.summary.matchingRequiredCount, 2);

        // Automatic recalculation when adding a new application via API
        await fetch(`${baseUrl}/api/applications`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                company: "CloudOps",
                role: "DevOps Intern",
                jobDescription: "Required Skills: Docker, Kubernetes."
            })
        });

        const afterNewApp = await (
            await fetch(`${baseUrl}/api/skill-intelligence/analytics`)
        ).json();
        assert.equal(afterNewApp.skillGap.summary.internshipsAnalyzed, 2);
        assert.equal(afterNewApp.skillGap.summary.uniqueRequiredCount, 5);
    });
});
