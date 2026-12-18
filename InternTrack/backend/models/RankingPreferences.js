const mongoose = require("mongoose");

const DEFAULT_WEIGHTS = {
    requiredSkills: 40,
    preferredSkills: 10,
    stipend: 20,
    roleRelevance: 15,
    workMode: 10,
    location: 5
};

const weightFieldSchema = defaultValue => ({
    type: Number,
    default: defaultValue,
    min: 0,
    max: 100
});

const rankingPreferencesSchema = new mongoose.Schema({
    preferenceKey: {
        type: String,
        default: "default",
        unique: true,
        trim: true,
        maxlength: 40
    },
    weights: {
        requiredSkills: weightFieldSchema(DEFAULT_WEIGHTS.requiredSkills),
        preferredSkills: weightFieldSchema(DEFAULT_WEIGHTS.preferredSkills),
        stipend: weightFieldSchema(DEFAULT_WEIGHTS.stipend),
        roleRelevance: weightFieldSchema(DEFAULT_WEIGHTS.roleRelevance),
        workMode: weightFieldSchema(DEFAULT_WEIGHTS.workMode),
        location: weightFieldSchema(DEFAULT_WEIGHTS.location)
    },
    targetRoles: [{
        type: String,
        trim: true,
        maxlength: 100
    }],
    preferredWorkModes: [{
        type: String,
        enum: ["Remote", "Hybrid", "On-site"]
    }],
    preferredCities: [{
        type: String,
        trim: true,
        maxlength: 100
    }],
    willingToRelocate: {
        type: Boolean,
        default: true
    },
    preferredCurrency: {
        type: String,
        enum: ["₹", "$", "€"],
        default: "₹"
    },
    minAcceptableStipend: {
        type: Number,
        default: null,
        min: 0
    },
    desiredStipend: {
        type: Number,
        default: null,
        min: 0
    },
    includeRejected: {
        type: Boolean,
        default: false
    },
    includeSelected: {
        type: Boolean,
        default: true
    },
    excludeBelowMinStipend: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("RankingPreferences", rankingPreferencesSchema);
module.exports.DEFAULT_WEIGHTS = DEFAULT_WEIGHTS;
