const mongoose = require("mongoose");

const recommendationSchema = new mongoose.Schema({
    category: {
        type: String,
        required: true,
        trim: true
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    message: {
        type: String,
        required: true,
        trim: true
    },
    priority: {
        type: String,
        enum: ["high", "medium", "low"],
        default: "medium"
    }
}, { _id: false });

const resumeAnalysisSchema = new mongoose.Schema({
    application: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Application",
        required: true,
        index: true
    },
    applicationSnapshot: {
        company: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },
        role: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        }
    },
    resumeLabel: {
        type: String,
        default: "Pasted Resume",
        trim: true,
        maxlength: 150
    },
    sourceType: {
        type: String,
        enum: ["pdf", "text"],
        required: true
    },
    resumeTextSaved: {
        type: Boolean,
        default: false
    },
    // Stored only when user explicitly opts in; null by default for privacy
    resumeText: {
        type: String,
        default: null,
        maxlength: 50000
    },
    // Snapshot preserves comparisons even if the application is edited later
    jobDescriptionSnapshot: {
        type: String,
        required: true,
        trim: true,
        maxlength: 20000
    },
    skillMatchScore: {
        type: Number,
        default: null,
        min: 0,
        max: 100
    },
    documentSimilarityScore: {
        type: Number,
        required: true,
        min: 0,
        max: 100
    },
    matchedSkills: [{ type: String }],
    missingSkills: [{ type: String }],
    extraResumeSkills: [{ type: String }],
    jobSkills: [{ type: String }],
    resumeSkills: [{ type: String }],
    skillClassificationAvailable: {
        type: Boolean,
        default: false
    },
    requiredSkillCoverage: {
        type: {
            score: { type: Number, default: null, min: 0, max: 100 },
            matched: [{ type: String }],
            missing: [{ type: String }],
            total: { type: Number, default: 0, min: 0 }
        },
        default: null
    },
    preferredSkillCoverage: {
        type: {
            score: { type: Number, default: null, min: 0, max: 100 },
            matched: [{ type: String }],
            missing: [{ type: String }],
            total: { type: Number, default: 0, min: 0 }
        },
        default: null
    },
    inferredSkillCoverage: {
        type: {
            score: { type: Number, default: null, min: 0, max: 100 },
            matched: [{ type: String }],
            missing: [{ type: String }],
            total: { type: Number, default: 0, min: 0 }
        },
        default: null
    },
    recommendations: [recommendationSchema],
    disclaimer: {
        type: String,
        default:
            "These scores are estimates of text and skill overlap. They are not ATS scores or hiring probabilities."
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("ResumeAnalysis", resumeAnalysisSchema);
