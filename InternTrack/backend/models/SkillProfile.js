const mongoose = require("mongoose");
const { SKILL_CATEGORIES } = require("../services/skillExtractorService");

const profileSkillSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80
    },
    category: {
        type: String,
        enum: SKILL_CATEGORIES,
        default: "Other Skills"
    },
    proficiency: {
        type: String,
        enum: ["Not specified", "Beginner", "Intermediate", "Advanced"],
        default: "Not specified"
    },
    source: {
        type: String,
        enum: ["manual", "resume_import", "learning_confirmed"],
        default: "manual"
    },
    addedAt: {
        type: Date,
        default: Date.now
    }
}, { _id: false });

const skillProfileSchema = new mongoose.Schema({
    profileKey: {
        type: String,
        default: "default",
        unique: true,
        trim: true,
        maxlength: 40
    },
    targetRole: {
        type: String,
        default: "",
        trim: true,
        maxlength: 100
    },
    prioritizedApplicationIds: [{
        type: String,
        trim: true,
        maxlength: 64
    }],
    skills: {
        type: [profileSkillSchema],
        default: []
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("SkillProfile", skillProfileSchema);
