const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const {
    normalizeWeights,
    scoreStipendFactor,
    scoreRoleRelevanceFactor,
    scoreWorkModeFactor,
    scoreLocationFactor,
    calculateWeightedScore,
    rankOpportunities
} = require("../services/opportunityRankingService");
const { createApp } = require("../app");
const ApplicationModel = require("../models/Application");
const ResumeAnalysisModel = require("../models/ResumeAnalysis");
const SkillProfileModel = require("../models/SkillProfile");
const RankingPreferencesModel = require("../models/RankingPreferences");
const { createInMemoryModel } = require("./helpers/memoryStore");

async function startTestServer() {
    const Application = createInMemoryModel(ApplicationModel);
    const ResumeAnalysis = createInMemoryModel(ResumeAnalysisModel);
    const SkillProfile = createInMemoryModel(SkillProfileModel);
    const RankingPreferences = createInMemoryModel(RankingPreferencesModel);

    const app = createApp({
        Application,
        ResumeAnalysis,
        SkillProfile,
        RankingPreferences
    });

    const server = await new Promise(resolve => {
        const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });

    return {
        server,
        baseUrl: `http://127.0.0.1:${server.address().port}`,
        models: {
            Application,
            ResumeAnalysis,
            SkillProfile,
            RankingPreferences
        }
    };
}

describe("Opportunity Ranking — Verification Dataset & Scoring Algorithms", function() {
    const defaultWeights = {
        requiredSkills: 40,
        preferredSkills: 10,
        stipend: 20,
        roleRelevance: 15,
        workMode: 10,
        location: 5
    };

    it("matches exact manual verification scores for Alpha Analytics, Beta Technologies, and Gamma Systems", function() {
        const alpha = calculateWeightedScore(
            {
                requiredSkills: { score: 100, available: true },
                preferredSkills: { score: 50, available: true },
                stipend: { score: 80, available: true },
                roleRelevance: { score: 100, available: true },
                workMode: { score: 100, available: true },
                location: { score: 100, available: true }
            },
            defaultWeights
        );
        assert.equal(alpha.overallScore, 91);
        assert.equal(alpha.dataCompleteness, 100);

        const beta = calculateWeightedScore(
            {
                requiredSkills: { score: 75, available: true },
                preferredSkills: { score: 100, available: true },
                stipend: { score: 100, available: true },
                roleRelevance: { score: 80, available: true },
                workMode: { score: 50, available: true },
                location: { score: 100, available: true }
            },
            defaultWeights
        );
        assert.equal(beta.overallScore, 82);
        assert.equal(beta.dataCompleteness, 100);

        const gamma = calculateWeightedScore(
            {
                requiredSkills: { score: 50, available: true },
                preferredSkills: { score: 0, available: true },
                stipend: { score: null, available: false },
                roleRelevance: { score: 60, available: true },
                workMode: { score: 100, available: true },
                location: { score: null, available: false }
            },
            defaultWeights
        );
        assert.equal(gamma.weightedNumerator, 39);
        assert.equal(gamma.availableWeight, 75);
        assert.equal(gamma.overallScore, 52);
        assert.equal(gamma.dataCompleteness, 75);
        assert.equal(gamma.evaluationTier, "partially_evaluated");
    });

    it("ranks full application records and updates order when preference weights change", function() {
        const profileSkills = [
            { name: "Python" },
            { name: "SQL" },
            { name: "Excel" },
            { name: "Docker" }
        ];

        const basePrefs = {
            weights: { ...defaultWeights },
            targetRoles: ["Data Analyst"],
            preferredWorkModes: ["Remote"],
            preferredCities: ["Hyderabad"],
            willingToRelocate: true,
            preferredCurrency: "₹",
            desiredStipend: 25000,
            minAcceptableStipend: 15000
        };

        const applications = [
            {
                _id: "app-gamma",
                company: "Gamma Systems",
                role: "Data Scientist", // Adjacent domain -> 55 (or partial -> check rank order cleanly)
                platform: "Unstop",
                status: "Applied",
                workMode: "Remote",
                priority: "Low",
                stipend: 0, // Unknown
                jobDescription: "Required Skills: Python, Pandas.\nPreferred Skills: Tableau."
            },
            {
                _id: "app-beta",
                company: "Beta Technologies",
                role: "Business Intelligence Intern", // Related -> 75
                platform: "LinkedIn",
                status: "Applied",
                workMode: "Hybrid", // Partial vs Remote -> 50
                priority: "Medium",
                stipend: 25000, // 100
                structuredJobDetails: {
                    analyzedAt: new Date(),
                    location: "Hyderabad", // 100
                    requiredTechnicalSkills: ["Python", "SQL", "Excel", "Pandas"], // 3/4 = 75
                    preferredTechnicalSkills: ["Docker"] // 100
                }
            },
            {
                _id: "app-alpha",
                company: "Alpha Analytics",
                role: "Data Analyst Intern", // Exact normalized -> 100
                platform: "LinkedIn",
                status: "Shortlisted",
                workMode: "Remote", // 100
                priority: "High",
                stipend: 20000, // 80
                structuredJobDetails: {
                    analyzedAt: new Date(),
                    location: "Hyderabad", // 100
                    requiredTechnicalSkills: ["Python", "SQL", "Excel"], // 100
                    preferredTechnicalSkills: ["Docker", "Power BI"], // 50
                    inferredSkills: ["Tableau"] // Must remain informational
                }
            }
        ];

        const rankedDefault = rankOpportunities({
            applications,
            profileSkills,
            preferences: basePrefs
        });

        assert.deepEqual(
            rankedDefault.evaluatedOpportunities.map(o => o.company),
            ["Alpha Analytics", "Beta Technologies", "Gamma Systems"]
        );
        assert.equal(rankedDefault.evaluatedOpportunities[0].overallScore, 91);
        // Gamma Systems has Remote work mode -> Remote doesn't penalize location (100), so let's verify rank ordering and scores cleanly
        assert.ok(
            rankedDefault.evaluatedOpportunities[0].overallScore >
                rankedDefault.evaluatedOpportunities[1].overallScore
        );
        assert.ok(
            rankedDefault.evaluatedOpportunities[1].overallScore >
                rankedDefault.evaluatedOpportunities[2].overallScore
        );
        // Confirm inferred skill Tableau on Alpha did not lower its 100% required coverage
        assert.equal(
            rankedDefault.evaluatedOpportunities[0].requiredSkillCoverage,
            100
        );

        // Shift weight heavily toward Stipend (70%) and Preferred Skills (30%) -> Beta beats Alpha!
        const stipendFocusedPrefs = {
            ...basePrefs,
            weights: {
                requiredSkills: 0,
                preferredSkills: 30,
                stipend: 70,
                roleRelevance: 0,
                workMode: 0,
                location: 0
            }
        };

        const rankedStipend = rankOpportunities({
            applications,
            profileSkills,
            preferences: stipendFocusedPrefs
        });

        assert.equal(
            rankedStipend.evaluatedOpportunities[0].company,
            "Beta Technologies"
        );
        assert.equal(
            rankedStipend.evaluatedOpportunities[1].company,
            "Alpha Analytics"
        );
    });

    it("normalizes arbitrary weights, handles zero weights, empty datasets, and prevents incomplete postings from outranking", function() {
        const norm = normalizeWeights({
            requiredSkills: 80,
            preferredSkills: 20,
            stipend: 40,
            roleRelevance: 30,
            workMode: 20,
            location: 10
        });
        assert.equal(norm.rawWeightSum, 200);
        assert.equal(norm.normalizedWeights.requiredSkills, 40);
        assert.equal(norm.allZeroWeights, false);

        const zeroAll = normalizeWeights({
            requiredSkills: 0,
            preferredSkills: 0,
            stipend: 0,
            roleRelevance: 0,
            workMode: 0,
            location: 0
        });
        assert.equal(zeroAll.allZeroWeights, true);

        const empty = rankOpportunities({
            applications: [],
            profileSkills: [],
            preferences: { weights: defaultWeights }
        });
        assert.equal(empty.summary.totalEvaluated, 0);
        assert.equal(empty.summary.highestRanked, null);

        // Poorly documented posting with ONLY Work Mode: Remote (10% weight) must become Insufficient Data, NEVER rank #1 with 100%
        const poorlyDocumented = {
            _id: "app-sparse",
            company: "Mystery Corp",
            role: "",
            workMode: "Remote",
            stipend: 0,
            jobDescription: ""
        };
        const solidPosting = {
            _id: "app-solid",
            company: "Solid Analytics",
            role: "Data Analyst Intern",
            workMode: "Hybrid",
            stipend: 20000,
            jobDescription: "Required Skills: Python, SQL."
        };

        const result = rankOpportunities({
            applications: [poorlyDocumented, solidPosting],
            profileSkills: [{ name: "Python" }],
            preferences: {
                weights: defaultWeights,
                targetRoles: ["Data Analyst"],
                preferredWorkModes: ["Remote"],
                desiredStipend: 25000
            }
        });

        assert.equal(result.evaluatedOpportunities.length, 1);
        assert.equal(result.evaluatedOpportunities[0].company, "Solid Analytics");
        assert.equal(result.insufficientDataOpportunities.length, 1);
        assert.equal(
            result.insufficientDataOpportunities[0].overallScore,
            null
        );
        assert.equal(
            result.insufficientDataOpportunities[0].weightedRank,
            null
        );

        // Zero-weight all factors -> Insufficient Data cleanly
        const zeroResult = rankOpportunities({
            applications: [solidPosting],
            profileSkills: [{ name: "Python" }],
            preferences: {
                weights: {
                    requiredSkills: 0,
                    preferredSkills: 0,
                    stipend: 0,
                    roleRelevance: 0,
                    workMode: 0,
                    location: 0
                }
            }
        });
        assert.equal(zeroResult.summary.allZeroWeights, true);
        assert.equal(zeroResult.evaluatedOpportunities.length, 0);
        assert.equal(
            zeroResult.insufficientDataOpportunities[0].overallScore,
            null
        );
    });

    it("handles stipend ranges, unknown vs unpaid, annual exclusion, incomparable currency, and zero/missing desired stipend", function() {
        const prefs = {
            preferredCurrency: "₹",
            desiredStipend: 20000,
            minAcceptableStipend: 10000
        };

        // Unknown stipend (0 without unpaid) is NOT treated as confirmed zero
        const unknown = scoreStipendFactor(
            { stipend: 0, jobDescription: "Work on backend features." },
            prefs
        );
        assert.equal(unknown.available, false);
        assert.equal(unknown.stipendStatus, "unknown");

        // Explicitly unpaid is confirmed 0 and flagged below min
        const unpaid = scoreStipendFactor(
            { stipend: 0, jobDescription: "This is an unpaid internship." },
            prefs
        );
        assert.equal(unpaid.available, true);
        assert.equal(unpaid.stipendStatus, "unpaid");
        assert.equal(unpaid.score, 0);
        assert.equal(unpaid.belowMinimum, true);

        // Stipend range uses guaranteed minimum floor
        const range = scoreStipendFactor(
            {
                stipend: 15000,
                jobDescription: "Monthly Stipend: ₹15,000 - ₹30,000 per month."
            },
            prefs
        );
        assert.equal(range.available, true);
        assert.equal(range.minMonthly, 15000);
        assert.equal(range.maxMonthly, 30000);
        assert.equal(range.score, 75);

        // Annual salary excluded from monthly stipend scoring
        const annual = scoreStipendFactor(
            { stipend: 0, jobDescription: "CTC: 8 LPA post internship." },
            prefs
        );
        assert.equal(annual.available, false);
        assert.equal(annual.stipendStatus, "unavailable");

        // Currency mismatch marked unavailable
        const usd = scoreStipendFactor(
            { stipend: 1000, jobDescription: "Stipend: $1,000 / month." },
            prefs
        );
        assert.equal(usd.available, false);
        assert.equal(usd.stipendStatus, "incomparable_currency");

        // Zero desired stipend safely marks unavailable without division by zero
        const zeroDesired = scoreStipendFactor(
            { stipend: 20000 },
            { desiredStipend: 0, preferredCurrency: "₹" }
        );
        assert.equal(zeroDesired.available, false);
        assert.equal(zeroDesired.score, null);
    });

    it("evaluates role relevance, work mode, location compatibility, tie-breaking, filters, and sorts deterministically", function() {
        assert.equal(
            scoreRoleRelevanceFactor(
                { role: "Data Analyst Intern" },
                ["Data Analyst"]
            ).score,
            100
        );
        assert.equal(
            scoreRoleRelevanceFactor(
                { role: "Business Intelligence Intern" },
                ["Data Analyst"]
            ).score,
            75
        );
        assert.equal(
            scoreRoleRelevanceFactor(
                { role: "Frontend Developer Intern" },
                ["Data Analyst"]
            ).score,
            0
        );

        assert.equal(
            scoreWorkModeFactor(
                { workMode: "Hybrid" },
                { preferredWorkModes: ["Remote"] }
            ).score,
            50
        );
        assert.equal(
            scoreWorkModeFactor(
                { workMode: "Not specified" },
                { preferredWorkModes: ["Remote"] }
            ).score,
            null
        );

        // Remote does not penalize missing office location
        assert.equal(
            scoreLocationFactor(
                { structuredJobDetails: { location: "" } },
                { preferredCities: ["Hyderabad"], willingToRelocate: false },
                "Remote"
            ).score,
            100
        );
        assert.equal(
            scoreLocationFactor(
                { structuredJobDetails: { location: "Bangalore" } },
                { preferredCities: ["Bengaluru"], willingToRelocate: false },
                "On-site"
            ).score,
            100
        );
        assert.equal(
            scoreLocationFactor(
                { structuredJobDetails: { location: "Pune" } },
                { preferredCities: ["Bengaluru"], willingToRelocate: false },
                "On-site"
            ).score,
            0
        );
        assert.equal(
            scoreLocationFactor(
                { structuredJobDetails: { location: "" } },
                { preferredCities: ["Bengaluru"], willingToRelocate: false },
                "On-site"
            ).score,
            null
        );

        // Deterministic tie-breaking on identical overall scores + sort options retaining weightedRank
        const apps = [
            {
                _id: "000000000000000000000002",
                company: "B Co",
                role: "Data Analyst Intern",
                platform: "Unstop",
                status: "Applied",
                workMode: "Remote",
                priority: "Low",
                stipend: 20000,
                deadline: "2026-12-25",
                jobDescription: "Required Skills: Python."
            },
            {
                _id: "000000000000000000000001",
                company: "A Co",
                role: "Data Analyst Intern",
                platform: "LinkedIn",
                status: "Applied",
                workMode: "Remote",
                priority: "High",
                stipend: 20000,
                deadline: "2026-12-30",
                jobDescription: "Required Skills: Python."
            }
        ];

        const ranked = rankOpportunities({
            applications: apps,
            profileSkills: [{ name: "Python" }],
            preferences: {
                weights: defaultWeights,
                targetRoles: ["Data Analyst"],
                preferredWorkModes: ["Remote"],
                desiredStipend: 20000
            },
            sortBy: "deadline"
        });

        // B Co has earlier deadline -> appears first under sort=deadline, while still carrying deterministic tie-broken weightedRank #2!
        assert.equal(ranked.rankedOpportunities[0].company, "B Co");
        assert.equal(ranked.rankedOpportunities[0].weightedRank, 2);
        assert.equal(ranked.rankedOpportunities[1].company, "A Co");
        assert.equal(ranked.rankedOpportunities[1].weightedRank, 1);

        // Platform filter isolates LinkedIn
        const linkedinOnly = rankOpportunities({
            applications: apps,
            profileSkills: [{ name: "Python" }],
            preferences: { weights: defaultWeights, desiredStipend: 20000 },
            filters: { platform: "LinkedIn" }
        });
        assert.equal(linkedinOnly.rankedOpportunities.length, 1);
        assert.equal(linkedinOnly.rankedOpportunities[0].company, "A Co");
    });
});

describe("Opportunity Ranking HTTP API, Preference Persistence & Legacy Compatibility", function() {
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

    it("persists preferences, syncs target role cleanly with SkillProfile, handles invalid inputs, and resets defaults", async function() {
        // Pre-seed SkillProfile targetRole to verify fallback reuse
        await models.SkillProfile.create({
            profileKey: "default",
            targetRole: "Backend Engineer",
            skills: [{ name: "Node.js", category: "Backend Development" }]
        });

        const initPrefs = await (
            await fetch(`${baseUrl}/api/opportunity-ranking/preferences`)
        ).json();
        assert.deepEqual(initPrefs.preferences.targetRoles, [
            "Backend Engineer"
        ]);
        assert.equal(initPrefs.personalSkillsCount, 1);

        // Update preferences & verify SkillProfile targetRole stays synchronized
        const putRes = await fetch(
            `${baseUrl}/api/opportunity-ranking/preferences`,
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    weights: {
                        requiredSkills: 50,
                        preferredSkills: 10,
                        stipend: 20,
                        roleRelevance: 10,
                        workMode: 5,
                        location: 5
                    },
                    targetRoles: ["Data Analyst", "Business Intelligence"],
                    preferredWorkModes: ["Remote", "Hybrid"],
                    preferredCities: ["Hyderabad"],
                    desiredStipend: 30000,
                    minAcceptableStipend: 15000,
                    willingToRelocate: false
                })
            }
        );
        assert.equal(putRes.status, 200);
        const putBody = await putRes.json();
        assert.equal(putBody.preferences.weights.requiredSkills, 50);
        assert.deepEqual(putBody.preferences.preferredCities, ["Hyderabad"]);

        const syncedProfile = await models.SkillProfile.findOne({
            profileKey: "default"
        });
        assert.equal(syncedProfile.targetRole, "Data Analyst");

        // Reject invalid preferences with 400
        const badWeight = await fetch(
            `${baseUrl}/api/opportunity-ranking/preferences`,
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    weights: { requiredSkills: -10 }
                })
            }
        );
        assert.equal(badWeight.status, 400);

        const badMinStipend = await fetch(
            `${baseUrl}/api/opportunity-ranking/preferences`,
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    desiredStipend: 15000,
                    minAcceptableStipend: 30000
                })
            }
        );
        assert.equal(badMinStipend.status, 400);

        // Reset defaults cleanly
        const resetRes = await fetch(
            `${baseUrl}/api/opportunity-ranking/preferences/reset`,
            { method: "POST" }
        );
        assert.equal(resetRes.status, 200);
        const resetBody = await resetRes.json();
        assert.equal(resetBody.preferences.weights.requiredSkills, 40);
        assert.equal(resetBody.preferences.desiredStipend, null);
    });

    it("recalculates rankings automatically after SkillProfile updates, surfaces optional ResumeAnalysis reference, and serves explanations", async function() {
        // Legacy application without structuredJobDetails
        const app = await models.Application.create({
            company: "Insight Co",
            role: "Data Analyst Intern",
            workMode: "Remote",
            stipend: 25000,
            jobDescription:
                "Required Skills: Python, SQL.\nResponsibilities: Perform exploratory data analysis."
        });

        await models.ResumeAnalysis.create({
            application: app._id,
            applicationSnapshot: {
                company: "Insight Co",
                role: "Data Analyst Intern"
            },
            sourceType: "text",
            jobDescriptionSnapshot: app.jobDescription,
            skillMatchScore: 50,
            documentSimilarityScore: 88
        });

        await fetch(`${baseUrl}/api/opportunity-ranking/preferences`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                targetRoles: ["Data Analyst"],
                preferredWorkModes: ["Remote"],
                desiredStipend: 25000
            })
        });

        // Empty SkillProfile -> 0% required skill coverage, never substituted by ResumeAnalysis 88% similarity
        const beforeSkills = await (
            await fetch(`${baseUrl}/api/opportunity-ranking/rankings`)
        ).json();
        const cardBefore = beforeSkills.ranking.rankedOpportunities[0];
        assert.equal(cardBefore.requiredSkillCoverage, 0);
        assert.equal(cardBefore.resumeReference.documentSimilarityScore, 88);

        // Add Python & SQL via Skill Intelligence -> rankings recalculate automatically
        await fetch(`${baseUrl}/api/skill-intelligence/profile/skills`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Python" })
        });
        await fetch(`${baseUrl}/api/skill-intelligence/profile/skills`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "SQL" })
        });

        const afterSkills = await (
            await fetch(`${baseUrl}/api/opportunity-ranking/rankings`)
        ).json();
        const cardAfter = afterSkills.ranking.rankedOpportunities[0];
        assert.equal(cardAfter.requiredSkillCoverage, 100);
        assert.ok(cardAfter.overallScore > cardBefore.overallScore);

        // Explanation endpoint works and validates ObjectIds
        const explainRes = await fetch(
            `${baseUrl}/api/opportunity-ranking/explanations/${app._id}`
        );
        assert.equal(explainRes.status, 200);
        const explainBody = await explainRes.json();
        assert.equal(explainBody.evaluation.company, "Insight Co");
        assert.equal(explainBody.evaluation.factorBreakdown.length, 6);

        const badIdRes = await fetch(
            `${baseUrl}/api/opportunity-ranking/explanations/not-an-id`
        );
        assert.equal(badIdRes.status, 400);

        const missingRes = await fetch(
            `${baseUrl}/api/opportunity-ranking/explanations/507f1f77bcf86cd799439011`
        );
        assert.equal(missingRes.status, 404);
    });
});
