const express = require("express");
const {
    createJobDescriptionController
} = require("../controllers/jobDescriptionController");

function createJobDescriptionRouter() {
    const router = express.Router();
    const controller = createJobDescriptionController();

    router.post("/analyze", controller.analyze);

    return router;
}

module.exports = createJobDescriptionRouter();
module.exports.createJobDescriptionRouter = createJobDescriptionRouter;
