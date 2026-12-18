const {
    MAX_JOB_DESCRIPTION_CHARS,
    validateTextBounds
} = require("../services/pdfExtractionService");
const {
    analyzeJobDescription
} = require("../services/jobDescriptionAnalyzerService");

function createJobDescriptionController() {
    function analyze(req, res) {
        try {
            const rawText = req.body?.jobDescription;
            const jobDescription = validateTextBounds(
                rawText,
                "Job description",
                MAX_JOB_DESCRIPTION_CHARS
            );

            const extracted = analyzeJobDescription(jobDescription);

            return res.status(200).json({
                jobDescription,
                extracted
            });
        } catch (error) {
            if (error?.status) {
                return res.status(error.status).json({
                    message: error.message
                });
            }

            console.error("Job description analysis failed:", error.message);
            return res.status(500).json({
                message: "Internal server error"
            });
        }
    }

    return {
        analyze
    };
}

module.exports = {
    createJobDescriptionController
};
