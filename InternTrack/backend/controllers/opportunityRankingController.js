const mongoose = require("mongoose");
const ApplicationModel = require("../models/Application");
const ResumeAnalysisModel = require("../models/ResumeAnalysis");
const SkillProfileModel = require("../models/SkillProfile");
const RankingPreferencesModel = require("../models/RankingPreferences");
const { DEFAULT_WEIGHTS } = RankingPreferencesModel;
const {
    normalizeWeights,
    evaluateSingleOpportunity,
    rankOpportunities
} = require("../services/opportunityRankingService");

const VALID_WORK_MODES = ["Remote", "Hybrid", "On-site"];
const VALID_CURRENCIES = ["₹", "$", "€"];
const VALID_SORTS = [
    "overall_score",
    "required_skills",
    "stipend",
    "completeness",
    "deadline",
    "recent"
];
const MAX_STIPEND = 10000000;

function createHttpError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function handleError(res, error) {
    if (error.statusCode) {
        return res.status(error.statusCode).json({
            message: error.message
        });
    }

    if (error.name === "ValidationError" || error.name === "CastError") {
        return res.status(400).json({
            message: error.message
        });
    }

    console.error(error.message);
    return res.status(500).json({
        message: "Internal server error"
    });
}

function sanitizeStringArray(arr, { fieldName, maxItems = 20, maxLen = 100 } = {}) {
    if (!Array.isArray(arr)) {
        throw createHttpError(400, `${fieldName} must be an array.`);
    }
    if (arr.length > maxItems) {
        throw createHttpError(
            400,
            `${fieldName} cannot contain more than ${maxItems} entries.`
        );
    }

    const seen = new Set();
    const cleaned = [];
    for (const raw of arr) {
        const val = String(raw ?? "").trim();
        if (!val) continue;
        if (val.length > maxLen) {
            throw createHttpError(
                400,
                `Each item in ${fieldName} cannot exceed ${maxLen} characters.`
            );
        }
        const key = val.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            cleaned.push(val);
        }
    }

    return cleaned;
}

function parseOptionalStipend(rawValue, fieldLabel) {
    if (rawValue === null || rawValue === undefined || rawValue === "") {
        return null;
    }

    const num = Number(rawValue);
    if (!Number.isFinite(num) || num < 0 || num > MAX_STIPEND) {
        throw createHttpError(
            400,
            `${fieldLabel} must be a non-negative number up to ${MAX_STIPEND.toLocaleString(
                "en-IN"
            )}.`
        );
    }

    return Math.round(num);
}

function serializePreferences(doc, skillProfileTargetRole = "") {
    const plain = typeof doc?.toObject === "function" ? doc.toObject() : doc || {};
    const storedTargetRoles = Array.isArray(plain.targetRoles)
        ? plain.targetRoles.filter(Boolean)
        : [];
    const effectiveTargetRoles =
        storedTargetRoles.length > 0
            ? storedTargetRoles
            : skillProfileTargetRole
            ? [skillProfileTargetRole]
            : [];

    const weights = {
        requiredSkills: Number(
            plain.weights?.requiredSkills ?? DEFAULT_WEIGHTS.requiredSkills
        ),
        preferredSkills: Number(
            plain.weights?.preferredSkills ?? DEFAULT_WEIGHTS.preferredSkills
        ),
        stipend: Number(plain.weights?.stipend ?? DEFAULT_WEIGHTS.stipend),
        roleRelevance: Number(
            plain.weights?.roleRelevance ?? DEFAULT_WEIGHTS.roleRelevance
        ),
        workMode: Number(plain.weights?.workMode ?? DEFAULT_WEIGHTS.workMode),
        location: Number(plain.weights?.location ?? DEFAULT_WEIGHTS.location)
    };

    const { normalizedWeights, allZeroWeights } = normalizeWeights(weights);

    return {
        _id: plain._id || null,
        weights,
        normalizedWeights: Object.fromEntries(
            Object.entries(normalizedWeights).map(([k, v]) => [
                k,
                Math.round(v * 100) / 100
            ])
        ),
        allZeroWeights,
        targetRoles: effectiveTargetRoles,
        preferredWorkModes: Array.isArray(plain.preferredWorkModes)
            ? plain.preferredWorkModes
            : [],
        preferredCities: Array.isArray(plain.preferredCities)
            ? plain.preferredCities
            : [],
        willingToRelocate:
            plain.willingToRelocate === undefined
                ? true
                : Boolean(plain.willingToRelocate),
        preferredCurrency: VALID_CURRENCIES.includes(plain.preferredCurrency)
            ? plain.preferredCurrency
            : "₹",
        minAcceptableStipend:
            plain.minAcceptableStipend !== undefined
                ? plain.minAcceptableStipend
                : null,
        desiredStipend:
            plain.desiredStipend !== undefined ? plain.desiredStipend : null,
        includeRejected: Boolean(plain.includeRejected),
        includeSelected:
            plain.includeSelected === undefined
                ? true
                : Boolean(plain.includeSelected),
        excludeBelowMinStipend: Boolean(plain.excludeBelowMinStipend),
        updatedAt: plain.updatedAt || null
    };
}

function parseQueryFilters(query = {}) {
    const safeStr = (val, max = 100) => {
        if (val === undefined || val === null) return "";
        const str = String(val).trim();
        if (str.length > max) {
            throw createHttpError(400, "Query filter parameter too long.");
        }
        return str;
    };

    const sortBy = safeStr(query.sortBy) || "overall_score";
    if (!VALID_SORTS.includes(sortBy)) {
        throw createHttpError(
            400,
            `sortBy must be one of: ${VALID_SORTS.join(", ")}`
        );
    }

    return {
        filters: {
            company: safeStr(query.company),
            role: safeStr(query.role),
            platform: safeStr(query.platform),
            status: safeStr(query.status),
            workMode: safeStr(query.workMode),
            location: safeStr(query.location),
            priority: safeStr(query.priority),
            minStipend: safeStr(query.minStipend, 20),
            maxStipend: safeStr(query.maxStipend, 20),
            minScore: safeStr(query.minScore, 10),
            minRequiredCoverage: safeStr(query.minRequiredCoverage, 10),
            completenessTier: safeStr(query.completenessTier, 30),
            excludeBelowMinStipend:
                String(query.excludeBelowMinStipend || "").toLowerCase() ===
                "true"
        },
        sortBy
    };
}

function createOpportunityRankingController({
    Application = ApplicationModel,
    ResumeAnalysis = ResumeAnalysisModel,
    SkillProfile = SkillProfileModel,
    RankingPreferences = RankingPreferencesModel
} = {}) {
    async function getOrCreateProfile() {
        let profile = await SkillProfile.findOne({ profileKey: "default" });
        if (!profile) {
            profile = await SkillProfile.create({
                profileKey: "default",
                targetRole: "",
                prioritizedApplicationIds: [],
                skills: []
            });
        }
        return profile;
    }

    async function getOrCreatePreferences() {
        let prefs = await RankingPreferences.findOne({
            preferenceKey: "default"
        });
        if (!prefs) {
            prefs = await RankingPreferences.create({
                preferenceKey: "default",
                weights: { ...DEFAULT_WEIGHTS },
                targetRoles: [],
                preferredWorkModes: [],
                preferredCities: [],
                willingToRelocate: true,
                preferredCurrency: "₹",
                minAcceptableStipend: null,
                desiredStipend: null,
                includeRejected: false,
                includeSelected: true,
                excludeBelowMinStipend: false
            });
        }
        return prefs;
    }

    async function loadApplications() {
        const q = Application.find();
        return typeof q?.sort === "function" ? await q.sort({ createdAt: -1 }) : await q;
    }

    async function loadAnalyses() {
        const q = ResumeAnalysis.find();
        return typeof q?.sort === "function" ? await q.sort({ createdAt: -1 }) : await q;
    }

    async function getPreferences(req, res) {
        try {
            const [prefs, profile] = await Promise.all([
                getOrCreatePreferences(),
                getOrCreateProfile()
            ]);

            return res.status(200).json({
                preferences: serializePreferences(prefs, profile.targetRole || ""),
                defaultWeights: DEFAULT_WEIGHTS,
                personalSkillsCount: (profile.skills || []).length
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function updatePreferences(req, res) {
        try {
            const body = req.body || {};
            const [prefs, profile] = await Promise.all([
                getOrCreatePreferences(),
                getOrCreateProfile()
            ]);

            if (Object.hasOwn(body, "weights")) {
                if (typeof body.weights !== "object" || body.weights === null || Array.isArray(body.weights)) {
                    throw createHttpError(400, "weights must be an object.");
                }
                const nextWeights = { ...prefs.weights };
                for (const key of Object.keys(DEFAULT_WEIGHTS)) {
                    if (Object.hasOwn(body.weights, key)) {
                        const val = Number(body.weights[key]);
                        if (!Number.isFinite(val) || val < 0 || val > 100) {
                            throw createHttpError(
                                400,
                                `Weight "${key}" must be a number between 0 and 100.`
                            );
                        }
                        nextWeights[key] = val;
                    }
                }
                prefs.weights = nextWeights;
            }

            if (Object.hasOwn(body, "targetRoles")) {
                const targetRoles = sanitizeStringArray(body.targetRoles, {
                    fieldName: "targetRoles",
                    maxItems: 15,
                    maxLen: 100
                });
                prefs.targetRoles = targetRoles;

                // Keep SkillProfile.targetRole synchronized to avoid conflicting preferences
                profile.targetRole = targetRoles[0] || "";
                await profile.save();
            }

            if (Object.hasOwn(body, "preferredWorkModes")) {
                const modes = sanitizeStringArray(body.preferredWorkModes, {
                    fieldName: "preferredWorkModes",
                    maxItems: 3,
                    maxLen: 30
                });
                for (const m of modes) {
                    if (!VALID_WORK_MODES.includes(m)) {
                        throw createHttpError(
                            400,
                            `Unsupported work mode preference: ${m}`
                        );
                    }
                }
                prefs.preferredWorkModes = modes;
            }

            if (Object.hasOwn(body, "preferredCities")) {
                prefs.preferredCities = sanitizeStringArray(
                    body.preferredCities,
                    {
                        fieldName: "preferredCities",
                        maxItems: 25,
                        maxLen: 100
                    }
                );
            }

            if (Object.hasOwn(body, "willingToRelocate")) {
                prefs.willingToRelocate = Boolean(body.willingToRelocate);
            }

            if (Object.hasOwn(body, "preferredCurrency")) {
                const currency = String(body.preferredCurrency || "").trim();
                if (!VALID_CURRENCIES.includes(currency)) {
                    throw createHttpError(
                        400,
                        `preferredCurrency must be one of: ${VALID_CURRENCIES.join(
                            ", "
                        )}`
                    );
                }
                prefs.preferredCurrency = currency;
            }

            const nextMin = Object.hasOwn(body, "minAcceptableStipend")
                ? parseOptionalStipend(
                      body.minAcceptableStipend,
                      "Minimum acceptable stipend"
                  )
                : prefs.minAcceptableStipend;
            const nextDesired = Object.hasOwn(body, "desiredStipend")
                ? parseOptionalStipend(
                      body.desiredStipend,
                      "Desired monthly stipend"
                  )
                : prefs.desiredStipend;

            if (
                nextDesired !== null &&
                nextDesired > 0 &&
                nextMin !== null &&
                nextMin > nextDesired
            ) {
                throw createHttpError(
                    400,
                    "Minimum acceptable stipend cannot exceed desired monthly stipend."
                );
            }

            prefs.minAcceptableStipend = nextMin;
            prefs.desiredStipend = nextDesired;

            if (Object.hasOwn(body, "includeRejected")) {
                prefs.includeRejected = Boolean(body.includeRejected);
            }
            if (Object.hasOwn(body, "includeSelected")) {
                prefs.includeSelected = Boolean(body.includeSelected);
            }
            if (Object.hasOwn(body, "excludeBelowMinStipend")) {
                prefs.excludeBelowMinStipend = Boolean(
                    body.excludeBelowMinStipend
                );
            }

            await prefs.save();

            return res.status(200).json({
                preferences: serializePreferences(prefs, profile.targetRole || "")
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function resetPreferences(req, res) {
        try {
            const [prefs, profile] = await Promise.all([
                getOrCreatePreferences(),
                getOrCreateProfile()
            ]);

            prefs.weights = { ...DEFAULT_WEIGHTS };
            prefs.targetRoles = profile.targetRole ? [profile.targetRole] : [];
            prefs.preferredWorkModes = [];
            prefs.preferredCities = [];
            prefs.willingToRelocate = true;
            prefs.preferredCurrency = "₹";
            prefs.minAcceptableStipend = null;
            prefs.desiredStipend = null;
            prefs.includeRejected = false;
            prefs.includeSelected = true;
            prefs.excludeBelowMinStipend = false;

            await prefs.save();

            return res.status(200).json({
                preferences: serializePreferences(prefs, profile.targetRole || "")
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function getRankings(req, res) {
        try {
            const { filters, sortBy } = parseQueryFilters(req.query);
            const [applications, analyses, profile, prefs] = await Promise.all([
                loadApplications(),
                loadAnalyses(),
                getOrCreateProfile(),
                getOrCreatePreferences()
            ]);

            const serializedPrefs = serializePreferences(
                prefs,
                profile.targetRole || ""
            );

            const ranking = rankOpportunities({
                applications,
                profileSkills: profile.skills || [],
                preferences: serializedPrefs,
                resumeAnalyses: analyses,
                filters,
                sortBy
            });

            return res.status(200).json({
                preferences: serializedPrefs,
                defaultWeights: DEFAULT_WEIGHTS,
                personalSkillsCount: (profile.skills || []).length,
                ranking
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function getExplanationById(req, res) {
        try {
            if (!mongoose.isValidObjectId(req.params.applicationId)) {
                throw createHttpError(400, "Invalid application id.");
            }

            const [application, profile, prefs, analyses] = await Promise.all([
                Application.findById(req.params.applicationId),
                getOrCreateProfile(),
                getOrCreatePreferences(),
                ResumeAnalysis.find({ application: req.params.applicationId })
            ]);

            if (!application) {
                throw createHttpError(404, "Application not found.");
            }

            const sortedAnalyses = Array.isArray(analyses)
                ? [...analyses].sort(
                      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
                  )
                : [];

            const serializedPrefs = serializePreferences(
                prefs,
                profile.targetRole || ""
            );

            const evaluation = evaluateSingleOpportunity(application, {
                profileSkills: profile.skills || [],
                preferences: serializedPrefs,
                latestResumeAnalysis: sortedAnalyses[0] || null
            });

            return res.status(200).json({
                evaluation,
                preferences: serializedPrefs
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    return {
        getPreferences,
        updatePreferences,
        resetPreferences,
        getRankings,
        getExplanationById
    };
}

module.exports = {
    createOpportunityRankingController
};
