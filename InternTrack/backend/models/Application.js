const mongoose = require("mongoose");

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
        enum: [
            "Applied",
            "Shortlisted",
            "Interview",
            "Selected",
            "Rejected"
        ],
        default: "Applied"
    },
    appliedDate: {
        type: Date,
        default: Date.now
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