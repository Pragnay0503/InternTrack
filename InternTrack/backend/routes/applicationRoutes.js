const express = require("express");
const Application = require("../models/Application");

const router = express.Router();

// Handle errors
function handleError(res, error) {
    if (error.name === "ValidationError" ||
        error.name === "CastError") {
        return res.status(400).json({
            message: error.message
        });
    }

    console.error(error.message);

    res.status(500).json({
        message: "Internal server error"
    });
}

// Accept only permitted application fields
function getApplicationData(body) {
    const fields = [
        "company", "role", "stipend",
        "status", "appliedDate", "notes"
    ];

    const data = {};

    for (const field of fields) {
        if (Object.hasOwn(body || {}, field)) {
            data[field] = body[field];
        }
    }

    return data;
}

// CREATE an application
router.post("/", async function(req, res) {
    try {
        const application = await Application.create(
            getApplicationData(req.body)
        );

        res.status(201).json(application);

    } catch (error) {
        handleError(res, error);
    }
});

// READ all applications
router.get("/", async function(req, res) {
    try {
        const applications = await Application.find()
            .sort({ createdAt: -1 });

        res.status(200).json(applications);

    } catch (error) {
        handleError(res, error);
    }
});

// READ a single application
router.get("/:id", async function(req, res) {
    try {
        const application = await Application.findById(
            req.params.id
        );

        if (!application) {
            return res.status(404).json({
                message: "Application not found"
            });
        }

        res.status(200).json(application);

    } catch (error) {
        handleError(res, error);
    }
});

// UPDATE an application
router.put("/:id", async function(req, res) {
    try {
        const application = await Application.findById(
            req.params.id
        );

        if (!application) {
            return res.status(404).json({
                message: "Application not found"
            });
        }

        Object.assign(
            application,
            getApplicationData(req.body)
        );

        await application.save();

        res.status(200).json(application);

    } catch (error) {
        handleError(res, error);
    }
});

// DELETE an application
router.delete("/:id", async function(req, res) {
    try {
        const application =
            await Application.findByIdAndDelete(
                req.params.id
            );

        if (!application) {
            return res.status(404).json({
                message: "Application not found"
            });
        }

        res.status(200).json({
            message: "Application deleted successfully"
        });

    } catch (error) {
        handleError(res, error);
    }
});

module.exports = router;