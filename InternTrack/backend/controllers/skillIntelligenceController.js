const ApplicationModel = require("../models/Application");
const ResumeAnalysisModel = require("../models/ResumeAnalysis");
const SkillProfileModel = require("../models/SkillProfile");
const LearningProgressModel = require("../models/LearningProgress");
const {
    SKILL_CATEGORIES,
    normalizeSkillName,
    inferSkillCategory
} = require("../services/skillExtractorService");
const { analyzeSkillGaps } = require("../services/skillGapService");
const { buildLearningRoadmap } = require("../services/learningRoadmapService");

const VALID_PROFICIENCIES = [
    "Not specified",
    "Beginner",
    "Intermediate",
    "Advanced"
];
const VALID_SOURCES = ["manual", "resume_import", "learning_confirmed"];
const VALID_LEARNING_STATUSES = ["Not Started", "Learning", "Completed"];
const MAX_PROFILE_SKILLS = 200;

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

function serializeProfile(doc) {
    const plain = typeof doc?.toObject === "function" ? doc.toObject() : doc || {};
    return {
        _id: plain._id || null,
        targetRole: plain.targetRole || "",
        prioritizedApplicationIds: Array.isArray(plain.prioritizedApplicationIds)
            ? plain.prioritizedApplicationIds
            : [],
        skills: (plain.skills || [])
            .map(item => ({
                name: item.name,
                category: item.category || inferSkillCategory(item.name),
                proficiency: item.proficiency || "Not specified",
                source: item.source || "manual",
                addedAt: item.addedAt || null
            }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        updatedAt: plain.updatedAt || null
    };
}

function serializeProgress(doc) {
    const plain = typeof doc?.toObject === "function" ? doc.toObject() : doc || {};
    return {
        _id: plain._id,
        skillName: plain.skillName,
        skillKey: plain.skillKey,
        status: plain.status || "Not Started",
        notes: plain.notes || "",
        completedAt: plain.completedAt || null,
        confirmedInProfile: Boolean(plain.confirmedInProfile),
        updatedAt: plain.updatedAt || null
    };
}

function normalizeSkillEntryInput(rawItem, defaultSource = "manual") {
    const isString = typeof rawItem === "string";
    const rawName = isString ? rawItem : rawItem?.name;
    const rawString = String(rawName || "").trim();

    if (!rawString) {
        throw createHttpError(400, "Skill name must not be empty.");
    }
    if (rawString.length > 80) {
        throw createHttpError(400, "Skill name cannot exceed 80 characters.");
    }

    const name = normalizeSkillName(rawString);
    if (!name) {
        throw createHttpError(400, "Enter a valid skill name.");
    }

    const rawCategory = isString ? "" : String(rawItem?.category || "").trim();
    if (
        rawCategory &&
        rawCategory !== "Auto" &&
        !SKILL_CATEGORIES.includes(rawCategory)
    ) {
        throw createHttpError(400, `Unsupported skill category: ${rawCategory}`);
    }

    const rawProficiency = isString
        ? "Not specified"
        : String(rawItem?.proficiency || "Not specified").trim();
    if (!VALID_PROFICIENCIES.includes(rawProficiency)) {
        throw createHttpError(
            400,
            `Proficiency must be one of: ${VALID_PROFICIENCIES.join(", ")}`
        );
    }

    const rawSource = isString
        ? defaultSource
        : String(rawItem?.source || defaultSource).trim();
    const source = VALID_SOURCES.includes(rawSource)
        ? rawSource
        : defaultSource;

    const category = inferSkillCategory(name, rawCategory);

    return {
        name,
        category,
        proficiency: rawProficiency,
        source,
        addedAt:
            !isString && rawItem?.addedAt
                ? new Date(rawItem.addedAt)
                : new Date()
    };
}

function parseFiltersFromQuery(query = {}) {
    const safeStr = (val, max = 100) => {
        if (val === undefined || val === null) return "";
        const str = String(val).trim();
        if (str.length > max) {
            throw createHttpError(400, "Filter query parameter is too long.");
        }
        return str;
    };

    const prioritizedRaw = query.prioritizedApplicationIds;
    let prioritizedIds = null;
    if (typeof prioritizedRaw === "string" && prioritizedRaw.trim()) {
        prioritizedIds = prioritizedRaw
            .split(",")
            .map(id => id.trim())
            .filter(Boolean)
            .slice(0, 100);
    }

    return {
        role: safeStr(query.role),
        company: safeStr(query.company),
        platform: safeStr(query.platform),
        status: safeStr(query.status),
        workMode: safeStr(query.workMode),
        priority: safeStr(query.priority),
        excludeRejectedAndSelected:
            String(query.excludeRejectedAndSelected || "").toLowerCase() ===
            "true",
        skillCategory: safeStr(query.skillCategory),
        requirementType: safeStr(query.requirementType),
        matchFilter: safeStr(query.matchFilter),
        targetRole:
            query.targetRole !== undefined
                ? safeStr(query.targetRole)
                : undefined,
        prioritizedApplicationIds: prioritizedIds
    };
}

function createSkillIntelligenceController({
    Application = ApplicationModel,
    ResumeAnalysis = ResumeAnalysisModel,
    SkillProfile = SkillProfileModel,
    LearningProgress = LearningProgressModel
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

    async function loadSortedApplications() {
        const query = Application.find();
        return typeof query?.sort === "function"
            ? await query.sort({ createdAt: -1 })
            : await query;
    }

    async function loadSortedAnalyses() {
        const query = ResumeAnalysis.find();
        return typeof query?.sort === "function"
            ? await query.sort({ createdAt: -1 })
            : await query;
    }

    async function getProfile(req, res) {
        try {
            const profile = await getOrCreateProfile();
            return res.status(200).json({
                profile: serializeProfile(profile),
                categories: SKILL_CATEGORIES,
                proficiencies: VALID_PROFICIENCIES
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function updateProfile(req, res) {
        try {
            const body = req.body || {};
            const profile = await getOrCreateProfile();

            if (Object.hasOwn(body, "targetRole")) {
                if (typeof body.targetRole !== "string") {
                    throw createHttpError(400, "targetRole must be a string.");
                }
                const cleanedRole = body.targetRole.trim();
                if (cleanedRole.length > 100) {
                    throw createHttpError(
                        400,
                        "Target role cannot exceed 100 characters."
                    );
                }
                profile.targetRole = cleanedRole;
            }

            if (Object.hasOwn(body, "prioritizedApplicationIds")) {
                if (!Array.isArray(body.prioritizedApplicationIds)) {
                    throw createHttpError(
                        400,
                        "prioritizedApplicationIds must be an array."
                    );
                }
                if (body.prioritizedApplicationIds.length > 100) {
                    throw createHttpError(
                        400,
                        "Too many prioritized application IDs."
                    );
                }
                profile.prioritizedApplicationIds = [
                    ...new Set(
                        body.prioritizedApplicationIds
                            .map(id => String(id || "").trim())
                            .filter(Boolean)
                    )
                ];
            }

            if (Object.hasOwn(body, "skills")) {
                if (!Array.isArray(body.skills)) {
                    throw createHttpError(400, "skills must be an array.");
                }
                if (body.skills.length > MAX_PROFILE_SKILLS) {
                    throw createHttpError(
                        400,
                        `A personal skill profile can store at most ${MAX_PROFILE_SKILLS} skills.`
                    );
                }

                const dedupedMap = new Map();
                for (const rawItem of body.skills) {
                    const entry = normalizeSkillEntryInput(rawItem, "manual");
                    const key = entry.name.toLowerCase();
                    if (!dedupedMap.has(key)) {
                        dedupedMap.set(key, entry);
                    }
                }
                profile.skills = [...dedupedMap.values()];
            }

            await profile.save();

            return res.status(200).json({
                profile: serializeProfile(profile)
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function upsertProfileSkill(req, res) {
        try {
            const body = req.body || {};
            const entry = normalizeSkillEntryInput(body, "manual");
            const profile = await getOrCreateProfile();
            const existingSkills = [...(profile.skills || [])];

            const key = entry.name.toLowerCase();
            const existingIndex = existingSkills.findIndex(
                item => item.name.toLowerCase() === key
            );

            let alreadyExisted = false;

            if (existingIndex >= 0) {
                alreadyExisted = true;
                existingSkills[existingIndex] = {
                    ...existingSkills[existingIndex],
                    name: entry.name,
                    category: body.category
                        ? entry.category
                        : existingSkills[existingIndex].category,
                    proficiency: body.proficiency
                        ? entry.proficiency
                        : existingSkills[existingIndex].proficiency
                };
            } else {
                if (existingSkills.length >= MAX_PROFILE_SKILLS) {
                    throw createHttpError(
                        400,
                        `A personal skill profile can store at most ${MAX_PROFILE_SKILLS} skills.`
                    );
                }
                existingSkills.push(entry);
            }

            profile.skills = existingSkills;
            await profile.save();

            if (body.markConfirmedLearning || entry.source === "learning_confirmed") {
                const progressDoc = await LearningProgress.findOne({
                    skillKey: key
                });
                if (progressDoc) {
                    progressDoc.confirmedInProfile = true;
                    await progressDoc.save();
                }
            }

            return res.status(200).json({
                profile: serializeProfile(profile),
                skill: entry,
                alreadyExisted
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function removeProfileSkill(req, res) {
        try {
            const rawTarget = decodeURIComponent(
                String(req.params.skillName || "")
            ).trim();
            if (!rawTarget) {
                throw createHttpError(400, "Skill name parameter is required.");
            }

            const normalizedTarget = normalizeSkillName(rawTarget).toLowerCase();
            const rawLower = rawTarget.toLowerCase();

            const profile = await getOrCreateProfile();
            const beforeCount = (profile.skills || []).length;
            const remaining = (profile.skills || []).filter(item => {
                const itemLower = item.name.toLowerCase();
                return itemLower !== normalizedTarget && itemLower !== rawLower;
            });

            if (remaining.length === beforeCount) {
                throw createHttpError(
                    404,
                    `Skill "${rawTarget}" not found in personal skill profile.`
                );
            }

            profile.skills = remaining;
            await profile.save();

            return res.status(200).json({
                profile: serializeProfile(profile)
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function getResumeImportCandidates(req, res) {
        try {
            const [profile, analyses] = await Promise.all([
                getOrCreateProfile(),
                loadSortedAnalyses()
            ]);

            const confirmedSet = new Set(
                (profile.skills || []).map(item => item.name.toLowerCase())
            );

            const candidateMap = new Map();

            for (const analysis of analyses) {
                const label = `${
                    analysis.applicationSnapshot?.company || "Application"
                } — ${analysis.applicationSnapshot?.role || "Role"} (${
                    analysis.resumeLabel || "Resume"
                })`;

                for (const rawSkill of analysis.resumeSkills || []) {
                    const normalized = normalizeSkillName(rawSkill);
                    if (!normalized) continue;
                    const key = normalized.toLowerCase();

                    if (!candidateMap.has(key)) {
                        candidateMap.set(key, {
                            name: normalized,
                            category: inferSkillCategory(normalized),
                            alreadyInProfile: confirmedSet.has(key),
                            detectedInCount: 0,
                            sources: []
                        });
                    }

                    const candidate = candidateMap.get(key);
                    candidate.detectedInCount += 1;
                    if (
                        candidate.sources.length < 3 &&
                        !candidate.sources.includes(label)
                    ) {
                        candidate.sources.push(label);
                    }
                }
            }

            const candidates = [...candidateMap.values()].sort((a, b) =>
                a.name.localeCompare(b.name)
            );

            return res.status(200).json({
                candidates,
                analysesCount: analyses.length
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function importResumeSkills(req, res) {
        try {
            const rawSkills = req.body?.skills;
            if (!Array.isArray(rawSkills) || rawSkills.length === 0) {
                throw createHttpError(
                    400,
                    "Please select at least one reviewed skill to import."
                );
            }
            if (rawSkills.length > MAX_PROFILE_SKILLS) {
                throw createHttpError(
                    400,
                    `Cannot import more than ${MAX_PROFILE_SKILLS} skills at once.`
                );
            }

            const profile = await getOrCreateProfile();
            const existingMap = new Map(
                (profile.skills || []).map(item => [
                    item.name.toLowerCase(),
                    item
                ])
            );

            let importedCount = 0;
            let skippedDuplicates = 0;

            for (const rawItem of rawSkills) {
                // Default imported resume skills to "Not specified" so proficiency is never assumed
                const entry = normalizeSkillEntryInput(rawItem, "resume_import");
                entry.source = "resume_import";
                const key = entry.name.toLowerCase();

                if (existingMap.has(key)) {
                    skippedDuplicates += 1;
                    continue;
                }

                if (existingMap.size >= MAX_PROFILE_SKILLS) {
                    throw createHttpError(
                        400,
                        `Personal skill profile limit (${MAX_PROFILE_SKILLS} skills) reached.`
                    );
                }

                existingMap.set(key, entry);
                importedCount += 1;
            }

            profile.skills = [...existingMap.values()];
            await profile.save();

            return res.status(200).json({
                profile: serializeProfile(profile),
                importedCount,
                skippedDuplicates
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function getSkillAnalytics(req, res) {
        try {
            const filters = parseFiltersFromQuery(req.query);
            const [applications, profile, progressDocs] = await Promise.all([
                loadSortedApplications(),
                getOrCreateProfile(),
                LearningProgress.find()
            ]);

            const serializedProfile = serializeProfile(profile);
            const effectiveTargetRole =
                filters.targetRole !== undefined
                    ? filters.targetRole
                    : serializedProfile.targetRole;
            const effectivePrioritizedIds =
                filters.prioritizedApplicationIds !== null
                    ? filters.prioritizedApplicationIds
                    : serializedProfile.prioritizedApplicationIds;

            const skillGap = analyzeSkillGaps({
                applications,
                profileSkills: serializedProfile.skills,
                prioritizedApplicationIds: effectivePrioritizedIds,
                filters
            });

            const roadmap = buildLearningRoadmap({
                skillGapResult: skillGap,
                profileSkills: serializedProfile.skills,
                learningProgressDocs: progressDocs,
                targetRole: effectiveTargetRole,
                prioritizedApplicationIds: effectivePrioritizedIds,
                filters
            });

            return res.status(200).json({
                profile: serializedProfile,
                skillGap,
                roadmap
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function getLearningRoadmap(req, res) {
        try {
            const filters = parseFiltersFromQuery(req.query);
            const [applications, profile, progressDocs] = await Promise.all([
                loadSortedApplications(),
                getOrCreateProfile(),
                LearningProgress.find()
            ]);

            const serializedProfile = serializeProfile(profile);
            const effectiveTargetRole =
                filters.targetRole !== undefined
                    ? filters.targetRole
                    : serializedProfile.targetRole;
            const effectivePrioritizedIds =
                filters.prioritizedApplicationIds !== null
                    ? filters.prioritizedApplicationIds
                    : serializedProfile.prioritizedApplicationIds;

            const skillGap = analyzeSkillGaps({
                applications,
                profileSkills: serializedProfile.skills,
                prioritizedApplicationIds: effectivePrioritizedIds,
                filters
            });

            const roadmap = buildLearningRoadmap({
                skillGapResult: skillGap,
                profileSkills: serializedProfile.skills,
                learningProgressDocs: progressDocs,
                targetRole: effectiveTargetRole,
                prioritizedApplicationIds: effectivePrioritizedIds,
                filters
            });

            return res.status(200).json({
                profile: serializedProfile,
                roadmap,
                summary: skillGap.summary
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    async function updateLearningProgress(req, res) {
        try {
            const body = req.body || {};
            const rawName = String(body.skillName || "").trim();
            if (!rawName) {
                throw createHttpError(400, "skillName is required.");
            }
            if (rawName.length > 80) {
                throw createHttpError(
                    400,
                    "skillName cannot exceed 80 characters."
                );
            }

            const status = String(body.status || "").trim();
            if (!VALID_LEARNING_STATUSES.includes(status)) {
                throw createHttpError(
                    400,
                    `Learning status must be one of: ${VALID_LEARNING_STATUSES.join(
                        ", "
                    )}`
                );
            }

            const notes =
                body.notes !== undefined ? String(body.notes).trim() : undefined;
            if (notes !== undefined && notes.length > 1000) {
                throw createHttpError(
                    400,
                    "Learning notes cannot exceed 1000 characters."
                );
            }

            const skillName = normalizeSkillName(rawName);
            const skillKey = skillName.toLowerCase();
            const profile = await getOrCreateProfile();
            const profileHasSkill = (profile.skills || []).some(
                item => item.name.toLowerCase() === skillKey
            );

            let progressDoc = await LearningProgress.findOne({ skillKey });
            if (!progressDoc) {
                progressDoc = await LearningProgress.create({
                    skillName,
                    skillKey,
                    status,
                    notes: notes ?? "",
                    completedAt: status === "Completed" ? new Date() : null,
                    confirmedInProfile: profileHasSkill
                });
            } else {
                progressDoc.skillName = skillName;
                progressDoc.status = status;
                if (notes !== undefined) {
                    progressDoc.notes = notes;
                }
                progressDoc.completedAt =
                    status === "Completed"
                        ? progressDoc.completedAt || new Date()
                        : null;
                progressDoc.confirmedInProfile = profileHasSkill;
                await progressDoc.save();
            }

            return res.status(200).json({
                progress: serializeProgress(progressDoc),
                needsProfileConfirmation:
                    status === "Completed" && !profileHasSkill
            });
        } catch (error) {
            return handleError(res, error);
        }
    }

    return {
        getProfile,
        updateProfile,
        upsertProfileSkill,
        removeProfileSkill,
        getResumeImportCandidates,
        importResumeSkills,
        getSkillAnalytics,
        getLearningRoadmap,
        updateLearningProgress
    };
}

module.exports = {
    createSkillIntelligenceController
};
