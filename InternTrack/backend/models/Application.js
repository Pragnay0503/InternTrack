const mongoose = require("mongoose");

const STATUS_VALUES = [
    "Applied",
    "Shortlisted",
    "Interview",
    "Selected",
    "Rejected"
];

const statusHistoryEntrySchema = new mongoose.Schema({
    previousStatus: {
        type: String,
        enum: STATUS_VALUES,
        required: true
    },
    newStatus: {
        type: String,
        enum: STATUS_VALUES,
        required: true
    },
    changedAt: {
        type: Date,
        default: Date.now,
        required: true
    }
}, { _id: false });

const applicationSchema = new mongoose.Schema({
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
    },
    stipend: {
        type: Number,
        default: 0,
        required: true,
        min: 0,
        validate: {
            validator: Number.isInteger,
            message: "Stipend must be a whole number"
        }
    },
    status: {
        type: String,
        enum: STATUS_VALUES,
        default: "Applied"
    },
    statusHistory: {
        type: [statusHistoryEntrySchema],
        default: []
    },
    platform: {
        type: String,
        enum: [
            "LinkedIn",
            "Unstop",
            "Internshala",
            "Company Website",
            "Referral",
            "Other"
        ],
        default: "Other"
    },
    workMode: {
        type: String,
        enum: [
            "Remote",
            "Hybrid",
            "On-site",
            "Not specified"
        ],
        default: "Not specified"
    },
    priority: {
        type: String,
        enum: ["Low", "Medium", "High"],
        default: "Medium"
    },
    appliedDate: {
        type: Date,
        default: Date.now
    },
    deadline: {
        type: Date,
        default: null
    },
    lastFollowUp: {
        type: Date,
        default: null
    },
    applicationLink: {
        type: String,
        trim: true,
        default: "",
        maxlength: 2048,
        validate: {
            validator: function(value) {
                if (value === "") return true;

                try {
                    const url = new URL(value);
                    return url.protocol === "https:" ||
                           url.protocol === "http:";
                } catch {
                    return false;
                }
            },
            message: "Enter a valid application URL"
        }
    },
    jobDescription: {
        type: String,
        default: "",
        trim: true,
        maxlength: 20000
    },
    structuredJobDetails: {
        type: {
            requiredTechnicalSkills: [{ type: String, trim: true, maxlength: 80 }],
            preferredTechnicalSkills: [{ type: String, trim: true, maxlength: 80 }],
            inferredSkills: [{ type: String, trim: true, maxlength: 80 }],
            softSkills: [{ type: String, trim: true, maxlength: 80 }],
            educationalQualifications: [{ type: String, trim: true, maxlength: 120 }],
            eligibleAcademicYears: [{ type: String, trim: true, maxlength: 80 }],
            minimumCgpaOrPercentage: { type: String, default: "", trim: true, maxlength: 120 },
            stipendText: { type: String, default: "", trim: true, maxlength: 150 },
            stipendMin: { type: Number, default: null, min: 0 },
            stipendMax: { type: Number, default: null, min: 0 },
            duration: { type: String, default: "", trim: true, maxlength: 120 },
            location: { type: String, default: "", trim: true, maxlength: 150 },
            selectionProcess: [{ type: String, trim: true, maxlength: 150 }],
            responsibilities: [{ type: String, trim: true, maxlength: 300 }],
            analyzedAt: { type: Date, default: null }
        },
        default: null
    },
    notes: {
        type: String,
        default: "",
        trim: true,
        maxlength: 2000
    }
}, {
    timestamps: true
});

module.exports = mongoose.model(
    "Application", applicationSchema
);
