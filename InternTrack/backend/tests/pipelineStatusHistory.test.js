const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../app");
const ApplicationModel = require("../models/Application");
const ResumeAnalysisModel = require("../models/ResumeAnalysis");
const SkillProfileModel = require("../models/SkillProfile");
const RankingPreferencesModel = require("../models/RankingPreferences");
const { calculateWeightedScore } = require("../services/opportunityRankingService");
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

describe("Kanban Recruitment Pipeline & Application Status History API", function() {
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

    it("records statusHistory transitions cleanly across status updates, prevents duplicates, and blocks forged history", async function() {
        // Attempt to forge statusHistory during creation
        const createRes = await fetch(`${baseUrl}/api/applications`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                company: "Pipeline Labs",
                role: "Backend Intern",
                status: "Applied",
                statusHistory: [
                    {
                        previousStatus: "Applied",
                        newStatus: "Selected",
                        changedAt: new Date("2020-01-01")
                    }
                ]
            })
        });
        assert.equal(createRes.status, 201);
        const app = await createRes.json();
        assert.deepEqual(app.statusHistory, []);

        // Transition 1: Applied -> Shortlisted
        const t1Res = await fetch(`${baseUrl}/api/applications/${app._id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                status: "Shortlisted",
                expectedCurrentStatus: "Applied"
            })
        });
        assert.equal(t1Res.status, 200);
        const afterT1 = await t1Res.json();
        assert.equal(afterT1.status, "Shortlisted");
        assert.equal(afterT1.statusHistory.length, 1);
        assert.equal(afterT1.statusHistory[0].previousStatus, "Applied");
        assert.equal(afterT1.statusHistory[0].newStatus, "Shortlisted");
        assert.ok(afterT1.statusHistory[0].changedAt);

        // Unchanged status + priority update MUST NOT create a duplicate statusHistory entry
        const unchangedRes = await fetch(
            `${baseUrl}/api/applications/${app._id}`,
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    status: "Shortlisted",
                    priority: "High",
                    // Also test forged statusHistory on PUT is ignored
                    statusHistory: []
                })
            }
        );
        assert.equal(unchangedRes.status, 200);
        const afterUnchanged = await unchangedRes.json();
        assert.equal(afterUnchanged.priority, "High");
        assert.equal(afterUnchanged.statusHistory.length, 1);

        // Reject invalid status value with 400 and leave history intact
        const badRes = await fetch(`${baseUrl}/api/applications/${app._id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "Hired" })
        });
        assert.equal(badRes.status, 400);

        const checkRes = await (
            await fetch(`${baseUrl}/api/applications/${app._id}`)
        ).json();
        assert.equal(checkRes.status, "Shortlisted");
        assert.equal(checkRes.statusHistory.length, 1);
    });

    it("supports safe Undo, rejects stale/conflicting updates with 409, and updates Opportunity Ranking status filtering", async function() {
        await models.SkillProfile.create({
            profileKey: "default",
            skills: [{ name: "Python" }]
        });
        await models.RankingPreferences.create({
            preferenceKey: "default",
            targetRoles: ["Data Analyst"],
            preferredWorkModes: ["Remote"],
            desiredStipend: 20000,
            includeRejected: false
        });

        const app = await models.Application.create({
            company: "RankSync Co",
            role: "Data Analyst Intern",
            workMode: "Remote",
            stipend: 20000,
            jobDescription: "Required Skills: Python."
        });

        // Quick move: Applied -> Rejected (excludes it from Opportunity Ranking since includeRejected=false)
        const rejectRes = await fetch(`${baseUrl}/api/applications/${app._id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                status: "Rejected",
                expectedCurrentStatus: "Applied"
            })
        });
        assert.equal(rejectRes.status, 200);
        const rejectedApp = await rejectRes.json();

        const rankingWhenRejected = await (
            await fetch(`${baseUrl}/api/opportunity-ranking/rankings`)
        ).json();
        assert.equal(rankingWhenRejected.ranking.summary.totalDisplayed, 0);
        assert.equal(
            rankingWhenRejected.ranking.rankedOpportunities.length,
            0
        );
        assert.equal(rankingWhenRejected.ranking.summary.excludedByStatusCount, 1);

        // Stale conflict: trying to transition again expecting "Applied" -> 409 Conflict
        const staleConflictRes = await fetch(
            `${baseUrl}/api/applications/${app._id}`,
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    status: "Interview",
                    expectedCurrentStatus: "Applied"
                })
            }
        );
        assert.equal(staleConflictRes.status, 409);

        // Valid Undo back to Applied restores status, records reversal in history, and restores Opportunity Ranking visibility
        const undoRes = await fetch(`${baseUrl}/api/applications/${app._id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                status: "Applied",
                expectedCurrentStatus: "Rejected",
                expectedUpdatedAt: rejectedApp.updatedAt
            })
        });
        assert.equal(undoRes.status, 200);
        const undoneApp = await undoRes.json();
        assert.equal(undoneApp.status, "Applied");
        assert.equal(undoneApp.statusHistory.length, 2);
        assert.deepEqual(
            [
                undoneApp.statusHistory[0].previousStatus,
                undoneApp.statusHistory[0].newStatus,
                undoneApp.statusHistory[1].previousStatus,
                undoneApp.statusHistory[1].newStatus
            ],
            ["Applied", "Rejected", "Rejected", "Applied"]
        );

        const rankingAfterUndo = await (
            await fetch(`${baseUrl}/api/opportunity-ranking/rankings`)
        ).json();
        assert.equal(rankingAfterUndo.ranking.rankedOpportunities.length, 1);

        // Stale undo using old timestamp now returns 409 rather than overwriting newer state
        const staleUndoRes = await fetch(
            `${baseUrl}/api/applications/${app._id}`,
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    status: "Interview",
                    expectedCurrentStatus: "Applied",
                    expectedUpdatedAt: rejectedApp.updatedAt
                })
            }
        );
        assert.equal(staleUndoRes.status, 409);
    });

    it("preserves legacy records without statusHistory and records transitions cleanly once updated", async function() {
        const legacy = await models.Application.create({
            company: "Legacy Records Ltd",
            role: "Software Intern",
            status: "Applied"
        });

        const getRes = await (
            await fetch(`${baseUrl}/api/applications/${legacy._id}`)
        ).json();
        assert.deepEqual(getRes.statusHistory, []);

        const updateRes = await fetch(
            `${baseUrl}/api/applications/${legacy._id}`,
            {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: "Interview" })
            }
        );
        const updated = await updateRes.json();
        assert.equal(updated.statusHistory.length, 1);
        assert.equal(updated.statusHistory[0].previousStatus, "Applied");
        assert.equal(updated.statusHistory[0].newStatus, "Interview");
    });

    it("verifies theoretical vs realistic Gamma Systems factor score differences are input-driven, not a weighting bug", function() {
        const weights = {
            requiredSkills: 40,
            preferredSkills: 10,
            stipend: 20,
            roleRelevance: 15,
            workMode: 10,
            location: 5
        };

        // Theoretical Gamma: Role=60, WorkMode=100, Req=50, Pref=0, Stipend=null, Location=null -> 39 / 75 = 52%
        const theoreticalGamma = calculateWeightedScore(
            {
                requiredSkills: { score: 50, available: true },
                preferredSkills: { score: 0, available: true },
                stipend: { score: null, available: false },
                roleRelevance: { score: 60, available: true },
                workMode: { score: 100, available: true },
                location: { score: null, available: false }
            },
            weights
        );
        assert.equal(theoreticalGamma.weightedNumerator, 39);
        assert.equal(theoreticalGamma.availableWeight, 75);
        assert.equal(theoreticalGamma.overallScore, 52);

        // Live fixture Gamma: Business Intelligence Intern (Role=75), On-site vs Remote (WorkMode=0) -> 31.25 / 75 = 42%
        const liveFixtureGamma = calculateWeightedScore(
            {
                requiredSkills: { score: 50, available: true },
                preferredSkills: { score: 0, available: true },
                stipend: { score: null, available: false },
                roleRelevance: { score: 75, available: true },
                workMode: { score: 0, available: true },
                location: { score: null, available: false }
            },
            weights
        );
        assert.equal(liveFixtureGamma.weightedNumerator, 31.25);
        assert.equal(liveFixtureGamma.availableWeight, 75);
        assert.equal(liveFixtureGamma.overallScore, 42);
    });
});
