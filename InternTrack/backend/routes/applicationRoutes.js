const express = require("express");
const {
    createApplicationController
} = require("../controllers/applicationController");

function createApplicationRouter({ Application } = {}) {
    const router = express.Router();
    const controller = createApplicationController({ Application });

    router.post("/", controller.createApplication);
    router.get("/", controller.listApplications);
    router.get("/:id", controller.getApplicationById);
    router.put("/:id", controller.updateApplication);
    router.delete("/:id", controller.deleteApplication);

    return router;
}

module.exports = createApplicationRouter();
module.exports.createApplicationRouter = createApplicationRouter;
