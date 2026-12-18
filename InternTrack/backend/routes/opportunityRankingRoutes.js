const express = require("express");
const {
    createOpportunityRankingController
} = require("../controllers/opportunityRankingController");

function createOpportunityRankingRouter({
    Application,
    ResumeAnalysis,
    SkillProfile,
    RankingPreferences
} = {}) {
    const router = express.Router();
    const controller = createOpportunityRankingController({
        Application,
        ResumeAnalysis,
        SkillProfile,
        RankingPreferences
    });

    router.get("/preferences", controller.getPreferences);
    router.put("/preferences", controller.updatePreferences);
    router.post("/preferences/reset", controller.resetPreferences);

    router.get("/rankings", controller.getRankings);
    router.get(
        "/explanations/:applicationId",
        controller.getExplanationById
    );

    return router;
}

module.exports = createOpportunityRankingRouter();
module.exports.createOpportunityRankingRouter = createOpportunityRankingRouter;
