const mongoose = require("mongoose");

const learningProgressSchema = new mongoose.Schema({
    skillName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80
    },
    skillKey: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        unique: true,
        maxlength: 80
    },
    status: {
        type: String,
        enum: ["Not Started", "Learning", "Completed"],
        default: "Not Started"
    },
    notes: {
        type: String,
        default: "",
        trim: true,
        maxlength: 1000
    },
    completedAt: {
        type: Date,
        default: null
    },
    confirmedInProfile: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("LearningProgress", learningProgressSchema);
