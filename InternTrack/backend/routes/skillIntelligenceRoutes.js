const express = require("express");
const {
    createSkillIntelligenceController
} = require("../controllers/skillIntelligenceController");

function createSkillIntelligenceRouter({
    Application,
    ResumeAnalysis,
    SkillProfile,
    LearningProgress
} = {}) {
    const router = express.Router();
    const controller = createSkillIntelligenceController({
        Application,
        ResumeAnalysis,
        SkillProfile,
        LearningProgress
    });

    router.get("/profile", controller.getProfile);
    router.put("/profile", controller.updateProfile);
    router.post("/profile/skills", controller.upsertProfileSkill);
    router.delete("/profile/skills/:skillName", controller.removeProfileSkill);

    router.get(
        "/resume-import-candidates",
        controller.getResumeImportCandidates
    );
    router.post("/profile/import-resume", controller.importResumeSkills);

    router.get("/analytics", controller.getSkillAnalytics);
    router.get("/roadmap", controller.getLearningRoadmap);
    router.put("/roadmap/progress", controller.updateLearningProgress);

    return router;
}

module.exports = createSkillIntelligenceRouter();
module.exports.createSkillIntelligenceRouter = createSkillIntelligenceRouter;
