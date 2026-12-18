const mongoose = require("mongoose");
const ApplicationModel = require("../models/Application");

function sanitizeErrorMessage(message) {
    if (typeof message !== "string") return "";
    return message
        .replace(/mongodb\+srv:\/\/[^:]+:[^@]+@/, "mongodb+srv://****:****@")
        .replace(/mongodb:\/\/[^:]+:[^@]+@/, "mongodb://****:****@")
        .replace(/MONGO_URI\s*=\s*/gi, "MONGO_URI=***");
}

function handleError(res, error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
        return res.status(400).json({
            message: error.message
        });
    }

    if (error.code === 11000 || error.code === 11001) {
        const dupKey = error.keyValue ? JSON.stringify(error.keyValue) : "unknown field";
        return res.status(409).json({
            message: `Duplicate record detected for ${dupKey}. A record with these values already exists.`
        });
    }

    console.error(sanitizeErrorMessage(error.message));

    return res.status(500).json({
        message: "Internal server error"
    });
}

// Accept only permitted application fields from request body
function getApplicationData(body) {
    const fields = [
        "company",
        "role",
        "stipend",
        "status",
        "platform",
        "workMode",
        "priority",
        "appliedDate",
        "deadline",
        "lastFollowUp",
        "applicationLink",
        "jobDescription",
        "structuredJobDetails",
        "notes"
    ];

    const data = {};

    for (const field of fields) {
        if (Object.hasOwn(body || {}, field)) {
            data[field] = body[field];
        }
    }

    return data;
}

function createApplicationController({ Application = ApplicationModel } = {}) {
    async function createApplication(req, res) {
        try {
            const application = await Application.create(
                getApplicationData(req.body)
            );

            return res.status(201).json(application);
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function listApplications(req, res) {
        try {
            const query = Application.find();
            const applications = typeof query?.sort === "function"
                ? await query.sort({ createdAt: -1 })
                : await query;

            return res.status(200).json(applications);
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function getApplicationById(req, res) {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({
                    message: "Invalid application id"
                });
            }

            const application = await Application.findById(req.params.id);

            if (!application) {
                return res.status(404).json({
                    message: "Application not found"
                });
            }

            return res.status(200).json(application);
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function updateApplication(req, res) {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({
                    message: "Invalid application id"
                });
            }

            const existing = await Application.findById(req.params.id);

            if (!existing) {
                return res.status(404).json({
                    message: "Application not found"
                });
            }

            const data = getApplicationData(req.body);

            if (Object.keys(data).length === 0) {
                return res.status(400).json({
                    message: "No valid fields provided for update"
                });
            }

            const expectedStatus = Object.hasOwn(
                req.body || {},
                "expectedCurrentStatus"
            )
                ? req.body.expectedCurrentStatus
                : undefined;

            if (
                expectedStatus !== undefined &&
                expectedStatus !== existing.status
            ) {
                return res.status(409).json({
                    message: `Status conflict: application is currently "${existing.status}" rather than "${expectedStatus}".`,
                    currentApplication: existing
                });
            }

            const expectedUpdatedAt = req.body?.expectedUpdatedAt;
            if (expectedUpdatedAt && existing.updatedAt) {
                const actualIso = new Date(existing.updatedAt).toISOString();
                const expectedIso = new Date(expectedUpdatedAt).toISOString();
                if (actualIso !== expectedIso) {
                    return res.status(409).json({
                        message:
                            "Application was modified since this action was prepared. Latest state loaded.",
                        currentApplication: existing
                    });
                }
            }

            let historyEntry = null;
            if (Object.hasOwn(data, "status")) {
                const validStatuses = [
                    "Applied",
                    "Shortlisted",
                    "Interview",
                    "Selected",
                    "Rejected"
                ];
                if (!validStatuses.includes(data.status)) {
                    return res.status(400).json({
                        message: `Invalid status "${data.status}". Allowed statuses: ${validStatuses.join(
                            ", "
                        )}`
                    });
                }

                if (data.status !== existing.status) {
                    historyEntry = {
                        previousStatus: existing.status,
                        newStatus: data.status,
                        changedAt: new Date()
                    };
                }
            }

            if (typeof Application.findOneAndUpdate === "function") {
                const atomicFilter = { _id: req.params.id };
                if (historyEntry || expectedStatus !== undefined) {
                    atomicFilter.status = existing.status;
                }

                const updateOps = { $set: data };
                if (historyEntry) {
                    updateOps.$push = { statusHistory: historyEntry };
                }

                const updated = await Application.findOneAndUpdate(
                    atomicFilter,
                    updateOps,
                    { new: true, runValidators: true }
                );

                if (!updated) {
                    return res.status(409).json({
                        message:
                            "Application status changed concurrently. Please retry with the latest state."
                    });
                }

                return res.status(200).json(updated);
            }

            // In-memory store fallback preserves atomic status + history persistence in save()
            Object.assign(existing, data);
            if (historyEntry) {
                existing.statusHistory = [
                    ...(existing.statusHistory || []),
                    historyEntry
                ];
            }
            await existing.save();

            return res.status(200).json(existing);
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function deleteApplication(req, res) {
        try {
            if (!mongoose.isValidObjectId(req.params.id)) {
                return res.status(400).json({
                    message: "Invalid application id"
                });
            }

            const application = await Application.findByIdAndDelete(
                req.params.id
            );

            if (!application) {
                return res.status(404).json({
                    message: "Application not found"
                });
            }

            return res.status(200).json({
                message: "Application deleted successfully"
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    return {
        createApplication,
        listApplications,
        getApplicationById,
        updateApplication,
        deleteApplication
    };
}

module.exports = {
    createApplicationController
};
