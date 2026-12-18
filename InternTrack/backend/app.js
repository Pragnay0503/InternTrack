const express = require("express");
const cors = require("cors");
const { createApplicationRouter } = require("./routes/applicationRoutes");
const {
    createResumeAnalyzerRouter
} = require("./routes/resumeAnalyzerRoutes");
const {
    createJobDescriptionRouter
} = require("./routes/jobDescriptionRoutes");
const {
    createSkillIntelligenceRouter
} = require("./routes/skillIntelligenceRoutes");
const {
    createOpportunityRankingRouter
} = require("./routes/opportunityRankingRoutes");

function parseAllowedOrigins() {
    const rawOrigins = (process.env.CORS_ORIGIN || "")
        .split(",")
        .map(function(origin) {
            return origin.trim().replace(/\/+$/, "");
        })
        .filter(Boolean);

    return rawOrigins.length > 0 ? rawOrigins : ["http://localhost:5173"];
}

function createApp({
    Application,
    ResumeAnalysis,
    SkillProfile,
    LearningProgress,
    RankingPreferences
} = {}) {
    const app = express();
    const allowedOrigins = parseAllowedOrigins();

    app.use(cors({
        origin: allowedOrigins.length === 1
            ? allowedOrigins[0]
            : allowedOrigins
    }));

    app.use(express.json({
        limit: "250kb"
    }));

    app.get("/", function(req, res) {
        res.send("InternTrack Backend is Running");
    });

    app.use(
        "/api/applications",
        createApplicationRouter({ Application })
    );
    app.use(
        "/api/resume-analyzer",
        createResumeAnalyzerRouter({ Application, ResumeAnalysis })
    );
    app.use(
        "/api/job-descriptions",
        createJobDescriptionRouter()
    );
    app.use(
        "/api/skill-intelligence",
        createSkillIntelligenceRouter({
            Application,
            ResumeAnalysis,
            SkillProfile,
            LearningProgress
        })
    );
    app.use(
        "/api/opportunity-ranking",
        createOpportunityRankingRouter({
            Application,
            ResumeAnalysis,
            SkillProfile,
            RankingPreferences
        })
    );

    // Return structured JSON 404 errors for unmatched API routes
    app.use("/api", function(req, res) {
        res.status(404).json({
            message: `API route not found: ${req.method} ${req.originalUrl}`
        });
    });

    return app;
}

module.exports = {
    createApp,
    parseAllowedOrigins
};
