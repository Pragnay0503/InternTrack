const express = require("express");
const multer = require("multer");
const {
    createResumeAnalyzerController
} = require("../controllers/resumeAnalyzerController");
const { MAX_PDF_BYTES } = require("../services/pdfExtractionService");

function createResumeAnalyzerRouter({ Application, ResumeAnalysis } = {}) {
    const router = express.Router();
    const controller = createResumeAnalyzerController({
        Application,
        ResumeAnalysis
    });

    const upload = multer({
        storage: multer.memoryStorage(),
        limits: {
            fileSize: MAX_PDF_BYTES,
            files: 1
        }
    });

    function handlePdfUpload(req, res, next) {
        upload.single("resumePdf")(req, res, function(error) {
            if (!error) {
                return next();
            }

            if (error instanceof multer.MulterError) {
                if (error.code === "LIMIT_FILE_SIZE") {
                    return res.status(413).json({
                        message:
                            "PDF file exceeds the 5 MB size limit. Please upload a smaller PDF or paste your resume text instead."
                    });
                }

                return res.status(400).json({
                    message: error.message
                });
            }

            return res.status(400).json({
                message: "Invalid file upload request"
            });
        });
    }

    router.post("/analyze", handlePdfUpload, controller.analyzeResume);
    router.get("/analyses", controller.listAnalyses);
    router.get("/analyses/:id", controller.getAnalysisById);
    router.delete("/analyses/:id", controller.deleteAnalysis);
    router.get("/compare", controller.compareAnalyses);

    return router;
}

module.exports = createResumeAnalyzerRouter();
module.exports.createResumeAnalyzerRouter = createResumeAnalyzerRouter;
