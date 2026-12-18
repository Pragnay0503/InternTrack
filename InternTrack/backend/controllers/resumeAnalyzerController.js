const path = require("node:path");
const mongoose = require("mongoose");
const ApplicationModel = require("../models/Application");
const ResumeAnalysisModel = require("../models/ResumeAnalysis");
const {
    MAX_RESUME_TEXT_CHARS,
    MAX_JOB_DESCRIPTION_CHARS,
    createHttpError,
    validateTextBounds,
    extractTextFromPdfBuffer
} = require("../services/pdfExtractionService");
const { compareSkillSets } = require("../services/skillExtractorService");
const { calculateDocumentSimilarity } = require("../services/similarityService");
const { generateRecommendations } = require("../services/recommendationService");

const DISCLAIMER =
    "These scores are estimates of text and skill overlap. They are not ATS scores or hiring probabilities.";

function parseBoolean(value) {
    if (typeof value === "boolean") return value;
    if (typeof value === "string") {
        return value.trim().toLowerCase() === "true";
    }
    return false;
}

function sanitizeLabel(label, fallback) {
    const cleaned = path
        .basename(String(label || ""))
        .replace(/[\r\n\t]/g, " ")
        .trim()
        .slice(0, 150);

    return cleaned || fallback;
}

function parseOptionalSkillList(rawValue) {
    if (Array.isArray(rawValue)) {
        return rawValue.map(item => String(item).trim()).filter(Boolean);
    }

    if (typeof rawValue === "string" && rawValue.trim()) {
        try {
            const parsed = JSON.parse(rawValue);
            if (Array.isArray(parsed)) {
                return parsed.map(item => String(item).trim()).filter(Boolean);
            }
        } catch {
            return undefined;
        }
    }

    return undefined;
}

function serializeAnalysis(doc) {
    const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
    return {
        _id: plain._id,
        application: plain.application,
        applicationSnapshot: plain.applicationSnapshot,
        resumeLabel: plain.resumeLabel,
        sourceType: plain.sourceType,
        resumeTextSaved: Boolean(plain.resumeTextSaved),
        resumeText: plain.resumeTextSaved ? plain.resumeText : null,
        jobDescriptionSnapshot: plain.jobDescriptionSnapshot,
        skillMatchScore: plain.skillMatchScore,
        documentSimilarityScore: plain.documentSimilarityScore,
        matchedSkills: plain.matchedSkills || [],
        missingSkills: plain.missingSkills || [],
        extraResumeSkills: plain.extraResumeSkills || [],
        jobSkills: plain.jobSkills || [],
        resumeSkills: plain.resumeSkills || [],
        skillClassificationAvailable: Boolean(plain.skillClassificationAvailable),
        requiredSkillCoverage: plain.requiredSkillCoverage || null,
        preferredSkillCoverage: plain.preferredSkillCoverage || null,
        inferredSkillCoverage: plain.inferredSkillCoverage || null,
        recommendations: plain.recommendations || [],
        disclaimer: plain.disclaimer || DISCLAIMER,
        createdAt: plain.createdAt
    };
}

function createResumeAnalyzerController({
    Application = ApplicationModel,
    ResumeAnalysis = ResumeAnalysisModel
} = {}) {
    async function analyzeResume(req, res) {
        try {
            const shouldSave = parseBoolean(req.body?.save);
            const shouldSaveResumeText = parseBoolean(req.body?.saveResumeText);
            const applicationId = typeof req.body?.applicationId === "string"
                ? req.body.applicationId.trim()
                : "";

            let application = null;

            if (applicationId) {
                if (!mongoose.isValidObjectId(applicationId)) {
                    throw createHttpError(400, "Invalid application id");
                }

                application = await Application.findById(applicationId);
                if (!application) {
                    throw createHttpError(404, "Selected application not found");
                }
            } else if (shouldSave) {
                throw createHttpError(
                    400,
                    "Please select an existing internship application before saving this analysis."
                );
            }

            // Resolve job description from pasted input or selected application
            const pastedJobDescription = typeof req.body?.jobDescription === "string"
                ? req.body.jobDescription.trim()
                : "";

            let rawJobDescription = pastedJobDescription;

            if (!rawJobDescription && application) {
                rawJobDescription = String(application.jobDescription || "").trim();

                if (!rawJobDescription) {
                    throw createHttpError(
                        400,
                        "The selected application has no saved job description. Please paste the job description text to run the analysis."
                    );
                }
            }

            const jobDescriptionText = validateTextBounds(
                rawJobDescription,
                "Job description",
                MAX_JOB_DESCRIPTION_CHARS
            );

            // Resolve resume text strictly in memory from uploaded PDF or pasted text
            let resumeText;
            let sourceType;
            let resumeLabel;

            if (req.file) {
                resumeText = await extractTextFromPdfBuffer(req.file.buffer);
                sourceType = "pdf";
                resumeLabel = sanitizeLabel(
                    req.file.originalname,
                    "Uploaded Resume.pdf"
                );
            } else {
                resumeText = validateTextBounds(
                    req.body?.resumeText,
                    "Resume text",
                    MAX_RESUME_TEXT_CHARS
                );
                sourceType = "text";
                resumeLabel = sanitizeLabel(
                    req.body?.resumeLabel,
                    "Pasted Resume"
                );
            }

            const requestRequiredSkills = parseOptionalSkillList(
                req.body?.requiredSkills
            );
            const requestPreferredSkills = parseOptionalSkillList(
                req.body?.preferredSkills
            );
            const requestInferredSkills = parseOptionalSkillList(
                req.body?.inferredSkills
            );

            const savedDetails = application?.structuredJobDetails;
            const useSavedDetails =
                !requestRequiredSkills &&
                !requestPreferredSkills &&
                !requestInferredSkills &&
                savedDetails &&
                (Array.isArray(savedDetails.requiredTechnicalSkills) ||
                    Array.isArray(savedDetails.preferredTechnicalSkills) ||
                    Array.isArray(savedDetails.inferredSkills)) &&
                String(application.jobDescription || "").trim() ===
                    jobDescriptionText;

            const requiredSkillsOverride = requestRequiredSkills
                ? requestRequiredSkills
                : useSavedDetails
                ? savedDetails.requiredTechnicalSkills || []
                : undefined;

            const preferredSkillsOverride = requestPreferredSkills
                ? requestPreferredSkills
                : useSavedDetails
                ? savedDetails.preferredTechnicalSkills || []
                : undefined;

            const inferredSkillsOverride = requestInferredSkills
                ? requestInferredSkills
                : useSavedDetails
                ? savedDetails.inferredSkills || []
                : undefined;

            const skillResult = compareSkillSets(
                resumeText,
                jobDescriptionText,
                {
                    requiredSkillsOverride,
                    preferredSkillsOverride,
                    inferredSkillsOverride
                }
            );
            const documentSimilarityScore = calculateDocumentSimilarity(
                resumeText,
                jobDescriptionText
            );
            const recommendations = generateRecommendations({
                resumeText,
                ...skillResult,
                documentSimilarityScore
            });

            const basePayload = {
                application: application ? application._id : null,
                applicationSnapshot: application
                    ? {
                        company: application.company,
                        role: application.role
                    }
                    : null,
                resumeLabel,
                sourceType,
                resumeTextSaved: shouldSave && shouldSaveResumeText,
                resumeText:
                    shouldSave && shouldSaveResumeText ? resumeText : null,
                jobDescriptionSnapshot: jobDescriptionText,
                skillMatchScore: skillResult.skillMatchScore,
                documentSimilarityScore,
                matchedSkills: skillResult.matchedSkills,
                missingSkills: skillResult.missingSkills,
                extraResumeSkills: skillResult.extraResumeSkills,
                jobSkills: skillResult.jobSkills,
                resumeSkills: skillResult.resumeSkills,
                skillClassificationAvailable:
                    skillResult.skillClassificationAvailable,
                requiredSkillCoverage: skillResult.requiredSkillCoverage,
                preferredSkillCoverage: skillResult.preferredSkillCoverage,
                inferredSkillCoverage: skillResult.inferredSkillCoverage,
                recommendations,
                disclaimer: DISCLAIMER
            };

            if (shouldSave) {
                const created = await ResumeAnalysis.create(basePayload);

                return res.status(201).json({
                    saved: true,
                    analysis: serializeAnalysis(created)
                });
            }

            return res.status(200).json({
                saved: false,
                analysis: {
                    ...basePayload,
                    createdAt: new Date().toISOString()
                }
            });
        } catch (error) {
            if (error?.status) {
                return res.status(error.status).json({
                    message: error.message
                });
            }

            if (error.name === "ValidationError" || error.name === "CastError") {
                return res.status(400).json({
                    message: error.message
                });
            }

            console.error("Resume analysis failed:", error.message);
            return res.status(500).json({
                message: "Internal server error"
            });
        }
    }

    async function listAnalyses(req, res) {
        try {
            const filter = {};

            if (req.query?.applicationId) {
                const applicationId = String(req.query.applicationId).trim();
                if (!mongoose.isValidObjectId(applicationId)) {
                    return res.status(400).json({
                        message: "Invalid application id"
                    });
                }

                filter.application = applicationId;
            }

            const query = ResumeAnalysis.find(filter);
            const analyses = typeof query?.sort === "function"
                ? await query.sort({ createdAt: -1 })
                : await query;

            return res.status(200).json(analyses.map(serializeAnalysis));
        } catch (error) {
            console.error("Failed to list analyses:", error.message);
            return res.status(500).json({
                message: "Internal server error"
            });
        }
    }

    async function getAnalysisById(req, res) {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({
                    message: "Invalid analysis id"
                });
            }

            const analysis = await ResumeAnalysis.findById(req.params.id);
            if (!analysis) {
                return res.status(404).json({
                    message: "Analysis not found"
                });
            }

            return res.status(200).json(serializeAnalysis(analysis));
        } catch (error) {
            console.error("Failed to retrieve analysis:", error.message);
            return res.status(500).json({
                message: "Internal server error"
            });
        }
    }

    async function deleteAnalysis(req, res) {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({
                    message: "Invalid analysis id"
                });
            }

            const analysis = await ResumeAnalysis.findByIdAndDelete(
                req.params.id
            );
            if (!analysis) {
                return res.status(404).json({
                    message: "Analysis not found"
                });
            }

            return res.status(200).json({
                message: "Analysis deleted successfully"
            });
        } catch (error) {
            console.error("Failed to delete analysis:", error.message);
            return res.status(500).json({
                message: "Internal server error"
            });
        }
    }

    async function compareAnalyses(req, res) {
        try {
            const baselineId = String(req.query?.baselineId || "").trim();
            const revisedId = String(req.query?.revisedId || "").trim();

            if (
                !mongoose.isValidObjectId(baselineId) ||
                !mongoose.isValidObjectId(revisedId)
            ) {
                return res.status(400).json({
                    message: "Valid baselineId and revisedId are required"
                });
            }

            if (baselineId === revisedId) {
                return res.status(400).json({
                    message: "Select two different analyses to compare"
                });
            }

            const [baseline, revised] = await Promise.all([
                ResumeAnalysis.findById(baselineId),
                ResumeAnalysis.findById(revisedId)
            ]);

            if (!baseline || !revised) {
                return res.status(404).json({
                    message: "One or both analyses were not found"
                });
            }

            const normalizeSnapshot = text =>
                String(text || "").replace(/\s+/g, " ").trim();

            if (
                normalizeSnapshot(baseline.jobDescriptionSnapshot) !==
                normalizeSnapshot(revised.jobDescriptionSnapshot)
            ) {
                return res.status(400).json({
                    message:
                        "Comparisons are only supported between analyses of the same job description."
                });
            }

            const baselineMatched = new Set(baseline.matchedSkills || []);
            const revisedMatched = new Set(revised.matchedSkills || []);

            const skillsGained = (revised.matchedSkills || []).filter(
                skill => !baselineMatched.has(skill)
            );
            const skillsLost = (baseline.matchedSkills || []).filter(
                skill => !revisedMatched.has(skill)
            );

            const skillMatchDelta =
                baseline.skillMatchScore !== null &&
                revised.skillMatchScore !== null
                    ? revised.skillMatchScore - baseline.skillMatchScore
                    : null;

            const documentSimilarityDelta =
                revised.documentSimilarityScore -
                baseline.documentSimilarityScore;

            return res.status(200).json({
                baseline: serializeAnalysis(baseline),
                revised: serializeAnalysis(revised),
                skillMatchDelta,
                documentSimilarityDelta,
                skillsGained,
                skillsLost,
                stillMissingSkills: revised.missingSkills || []
            });
        } catch (error) {
            console.error("Failed to compare analyses:", error.message);
            return res.status(500).json({
                message: "Internal server error"
            });
        }
    }

    return {
        analyzeResume,
        listAnalyses,
        getAnalysisById,
        deleteAnalysis,
        compareAnalyses
    };
}

module.exports = {
    createResumeAnalyzerController,
    DISCLAIMER
};
