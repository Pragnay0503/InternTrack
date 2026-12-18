const {
    SKILL_CATEGORIES,
    classifyJobSkills,
    normalizeSkillName,
    deduplicateSkills,
    inferSkillCategory
} = require("./skillExtractorService");

const MARKET_SCOPE_DISCLAIMER =
    "These analytics represent skills extracted from your saved internship applications in InternTrack, not the entire job market.";

function toPercentOrNull(numerator, denominator) {
    if (!denominator || denominator <= 0) {
        return null;
    }
    return Math.round((numerator / denominator) * 100);
}

function buildPersonalSkillLookup(profileSkills = []) {
    const lookup = new Map();

    for (const item of profileSkills) {
        const rawName = typeof item === "string" ? item : item?.name;
        const normalizedName = normalizeSkillName(rawName);
        if (!normalizedName) continue;

        const key = normalizedName.toLowerCase();
        if (!lookup.has(key)) {
            const category = inferSkillCategory(
                normalizedName,
                typeof item === "object" ? item?.category : ""
            );
            lookup.set(key, {
                name: normalizedName,
                category,
                proficiency:
                    typeof item === "object" && item?.proficiency
                        ? item.proficiency
                        : "Not specified",
                source:
                    typeof item === "object" && item?.source
                        ? item.source
                        : "manual"
            });
        }
    }

    return lookup;
}

/**
 * Extract required, preferred, inferred, and soft skill buckets for one application.
 * Respects saved reviewed structuredJobDetails and enforces required > preferred > inferred precedence.
 */
function extractApplicationSkillBreakdown(application, personalSkillLookup = null) {
    const details = application?.structuredJobDetails || null;
    const rawJd = String(application?.jobDescription || "").trim();

    const hasStructuredArrays = Boolean(
        details &&
            ((Array.isArray(details.requiredTechnicalSkills) &&
                details.requiredTechnicalSkills.length > 0) ||
                (Array.isArray(details.preferredTechnicalSkills) &&
                    details.preferredTechnicalSkills.length > 0) ||
                (Array.isArray(details.inferredSkills) &&
                    details.inferredSkills.length > 0) ||
                (Array.isArray(details.softSkills) &&
                    details.softSkills.length > 0))
    );

    const hasReviewedDetails = Boolean(
        details && (details.analyzedAt || hasStructuredArrays)
    );

    let rawRequired = [];
    let rawPreferred = [];
    let rawInferred = [];
    let rawSoft = [];
    let classificationSource = "job_description_nlp";

    if (hasReviewedDetails) {
        classificationSource = "reviewed_structured_details";
        rawRequired = deduplicateSkills(details.requiredTechnicalSkills || []);
        rawPreferred = deduplicateSkills(details.preferredTechnicalSkills || []);
        rawInferred = deduplicateSkills(details.inferredSkills || []);
        rawSoft = deduplicateSkills(details.softSkills || []);
    } else if (rawJd) {
        const classified = classifyJobSkills(rawJd);
        rawRequired = deduplicateSkills(classified.requiredTechnicalSkills);
        rawPreferred = deduplicateSkills(classified.preferredTechnicalSkills);
        rawInferred = deduplicateSkills(classified.inferredSkills);
        rawSoft = deduplicateSkills(classified.softSkills);
    }

    // Enforce required > preferred > inferred precedence within each internship
    const requiredKeys = new Set();
    const requiredSkills = [];
    for (const skill of rawRequired) {
        const key = skill.toLowerCase();
        if (!requiredKeys.has(key)) {
            requiredKeys.add(key);
            requiredSkills.push(skill);
        }
    }

    const preferredKeys = new Set();
    const preferredSkills = [];
    for (const skill of rawPreferred) {
        const key = skill.toLowerCase();
        if (!requiredKeys.has(key) && !preferredKeys.has(key)) {
            preferredKeys.add(key);
            preferredSkills.push(skill);
        }
    }

    const inferredKeys = new Set();
    const inferredSkills = [];
    for (const skill of rawInferred) {
        const key = skill.toLowerCase();
        if (
            !requiredKeys.has(key) &&
            !preferredKeys.has(key) &&
            !inferredKeys.has(key)
        ) {
            inferredKeys.add(key);
            inferredSkills.push(skill);
        }
    }

    // Keep soft skills separate from technical coverage
    const softKeys = new Set();
    const softSkills = [];
    for (const skill of rawSoft) {
        const key = skill.toLowerCase();
        if (
            !requiredKeys.has(key) &&
            !preferredKeys.has(key) &&
            !inferredKeys.has(key) &&
            !softKeys.has(key)
        ) {
            softKeys.add(key);
            softSkills.push(skill);
        }
    }

    const totalDetectedCount =
        requiredSkills.length +
        preferredSkills.length +
        inferredSkills.length +
        softSkills.length;

    const isUsable =
        hasReviewedDetails || totalDetectedCount > 0 || rawJd.length >= 20;

    let exclusionReason = "";
    if (!isUsable) {
        exclusionReason = rawJd.length === 0
            ? "Missing job description and reviewed skill details"
            : "Insufficient job description text and no recognized skills";
    }

    const baseInfo = {
        _id: String(application?._id || ""),
        company: String(application?.company || "Unknown Company").trim(),
        role: String(application?.role || "Unknown Role").trim(),
        status: application?.status || "Applied",
        platform: application?.platform || "Other",
        workMode: application?.workMode || "Not specified",
        priority: application?.priority || "Medium",
        analyzed: isUsable,
        exclusionReason,
        classificationSource,
        requiredSkills,
        preferredSkills,
        inferredSkills,
        softSkills
    };

    if (!personalSkillLookup) {
        return baseInfo;
    }

    const matchedRequired = requiredSkills.filter(skill =>
        personalSkillLookup.has(skill.toLowerCase())
    );
    const missingRequired = requiredSkills.filter(
        skill => !personalSkillLookup.has(skill.toLowerCase())
    );
    const matchedPreferred = preferredSkills.filter(skill =>
        personalSkillLookup.has(skill.toLowerCase())
    );
    const missingPreferred = preferredSkills.filter(
        skill => !personalSkillLookup.has(skill.toLowerCase())
    );
    const matchedInferred = inferredSkills.filter(skill =>
        personalSkillLookup.has(skill.toLowerCase())
    );
    const missingInferred = inferredSkills.filter(
        skill => !personalSkillLookup.has(skill.toLowerCase())
    );

    return {
        ...baseInfo,
        matchedRequired,
        missingRequired,
        matchedPreferred,
        missingPreferred,
        matchedInferred,
        missingInferred,
        requiredCoverage: toPercentOrNull(
            matchedRequired.length,
            requiredSkills.length
        ),
        preferredCoverage: toPercentOrNull(
            matchedPreferred.length,
            preferredSkills.length
        ),
        inferredCoverage: toPercentOrNull(
            matchedInferred.length,
            inferredSkills.length
        )
    };
}

/**
 * Reusable compatibility helper exposed for future Opportunity Ranking System.
 */
function computeApplicationSkillCompatibility(application, personalSkills = []) {
    const personalSkillLookup = buildPersonalSkillLookup(personalSkills);
    const breakdown = extractApplicationSkillBreakdown(
        application,
        personalSkillLookup
    );

    return {
        applicationId: breakdown._id,
        company: breakdown.company,
        role: breakdown.role,
        analyzed: breakdown.analyzed,
        exclusionReason: breakdown.exclusionReason,
        classificationSource: breakdown.classificationSource,
        requiredScore: breakdown.requiredCoverage,
        preferredScore: breakdown.preferredCoverage,
        inferredScore: breakdown.inferredCoverage,
        matchedRequired: breakdown.matchedRequired,
        missingRequired: breakdown.missingRequired,
        matchedPreferred: breakdown.matchedPreferred,
        missingPreferred: breakdown.missingPreferred,
        matchedInferred: breakdown.matchedInferred,
        missingInferred: breakdown.missingInferred,
        softSkills: breakdown.softSkills
    };
}

function normalizeFilterText(value) {
    return String(value || "").trim();
}

function filterApplications(applications = [], filters = {}) {
    const roleFilter = normalizeFilterText(filters.role).toLowerCase();
    const companyFilter = normalizeFilterText(filters.company).toLowerCase();
    const platformFilter = normalizeFilterText(filters.platform);
    const statusFilter = normalizeFilterText(filters.status);
    const workModeFilter = normalizeFilterText(filters.workMode);
    const priorityFilter = normalizeFilterText(filters.priority);
    const excludeRejectedAndSelected =
        filters.excludeRejectedAndSelected === true ||
        String(filters.excludeRejectedAndSelected).toLowerCase() === "true";

    return applications.filter(app => {
        if (
            excludeRejectedAndSelected &&
            (app.status === "Rejected" || app.status === "Selected")
        ) {
            return false;
        }

        if (roleFilter && roleFilter !== "all") {
            const appRole = String(app.role || "").trim().toLowerCase();
            if (!appRole.includes(roleFilter)) {
                return false;
            }
        }

        if (companyFilter && companyFilter !== "all") {
            const appCompany = String(app.company || "").trim().toLowerCase();
            if (!appCompany.includes(companyFilter)) {
                return false;
            }
        }

        if (platformFilter && platformFilter.toLowerCase() !== "all") {
            if ((app.platform || "Other") !== platformFilter) {
                return false;
            }
        }

        if (statusFilter && statusFilter.toLowerCase() !== "all") {
            if ((app.status || "Applied") !== statusFilter) {
                return false;
            }
        }

        if (workModeFilter && workModeFilter.toLowerCase() !== "all") {
            if ((app.workMode || "Not specified") !== workModeFilter) {
                return false;
            }
        }

        if (priorityFilter && priorityFilter.toLowerCase() !== "all") {
            if ((app.priority || "Medium") !== priorityFilter) {
                return false;
            }
        }

        return true;
    });
}

function buildFilterDescription(filters = {}, totalCount, filteredCount) {
    const activeParts = [];
    if (normalizeFilterText(filters.role) && normalizeFilterText(filters.role).toLowerCase() !== "all") {
        activeParts.push(`Role matches "${normalizeFilterText(filters.role)}"`);
    }
    if (normalizeFilterText(filters.company) && normalizeFilterText(filters.company).toLowerCase() !== "all") {
        activeParts.push(`Company matches "${normalizeFilterText(filters.company)}"`);
    }
    if (normalizeFilterText(filters.platform) && normalizeFilterText(filters.platform).toLowerCase() !== "all") {
        activeParts.push(`Platform: ${normalizeFilterText(filters.platform)}`);
    }
    if (normalizeFilterText(filters.status) && normalizeFilterText(filters.status).toLowerCase() !== "all") {
        activeParts.push(`Status: ${normalizeFilterText(filters.status)}`);
    }
    if (normalizeFilterText(filters.workMode) && normalizeFilterText(filters.workMode).toLowerCase() !== "all") {
        activeParts.push(`Work Mode: ${normalizeFilterText(filters.workMode)}`);
    }
    if (normalizeFilterText(filters.priority) && normalizeFilterText(filters.priority).toLowerCase() !== "all") {
        activeParts.push(`Priority: ${normalizeFilterText(filters.priority)}`);
    }
    if (
        filters.excludeRejectedAndSelected === true ||
        String(filters.excludeRejectedAndSelected).toLowerCase() === "true"
    ) {
        activeParts.push("Excluding Rejected & Selected");
    }

    const skillParts = [];
    if (
        normalizeFilterText(filters.skillCategory) &&
        normalizeFilterText(filters.skillCategory).toLowerCase() !== "all"
    ) {
        skillParts.push(`Category: ${normalizeFilterText(filters.skillCategory)}`);
    }
    if (
        normalizeFilterText(filters.requirementType) &&
        normalizeFilterText(filters.requirementType).toLowerCase() !== "all"
    ) {
        skillParts.push(`Tier: ${normalizeFilterText(filters.requirementType)}`);
    }
    if (
        normalizeFilterText(filters.matchFilter) &&
        normalizeFilterText(filters.matchFilter).toLowerCase() !== "all"
    ) {
        skillParts.push(`Match: ${normalizeFilterText(filters.matchFilter)}`);
    }

    const isAppSubset = activeParts.length > 0 && filteredCount < totalCount;
    const isAnyFilter = activeParts.length > 0 || skillParts.length > 0;

    if (!isAnyFilter) {
        return {
            isFilteredSubset: false,
            activeFilterSummary: "Showing all saved internship applications."
        };
    }

    const allLabels = [...activeParts, ...skillParts].join(" • ");
    return {
        isFilteredSubset: isAppSubset || activeParts.length > 0 || skillParts.length > 0,
        activeFilterSummary: `Filtered view (${filteredCount} of ${totalCount} applications): ${allLabels}`
    };
}

function getOrInitSkillEntry(map, name, personalSkillLookup, categoryOverrideMap = null) {
    const key = name.toLowerCase();
    if (map.has(key)) {
        return map.get(key);
    }

    const profileEntry = personalSkillLookup.get(key);
    const category =
        profileEntry?.category ||
        categoryOverrideMap?.get(key) ||
        inferSkillCategory(name);

    const entry = {
        key,
        name,
        category,
        matched: Boolean(profileEntry),
        userProficiency: profileEntry?.proficiency || null,
        requiredAppIds: new Set(),
        preferredAppIds: new Set(),
        inferredAppIds: new Set(),
        overallAppIds: new Set(),
        sources: new Set(),
        roleNames: new Set(),
        companyNames: new Set(),
        highPriorityAppIds: new Set(),
        prioritizedAppIds: new Set()
    };

    map.set(key, entry);
    return entry;
}

function matchesSkillFilters(skillEntry, filters = {}) {
    const skillCategory = normalizeFilterText(filters.skillCategory);
    const requirementType = normalizeFilterText(filters.requirementType).toLowerCase();
    const matchFilter = normalizeFilterText(filters.matchFilter).toLowerCase();

    if (skillCategory && skillCategory.toLowerCase() !== "all") {
        if (skillEntry.category !== skillCategory) {
            return false;
        }
    }

    if (requirementType === "required" && skillEntry.requiredCount === 0) {
        return false;
    }
    if (requirementType === "preferred" && skillEntry.preferredCount === 0) {
        return false;
    }
    if (requirementType === "inferred" && skillEntry.inferredCount === 0) {
        return false;
    }

    if (matchFilter === "matching" && !skillEntry.matched) {
        return false;
    }
    if (matchFilter === "missing" && skillEntry.matched) {
        return false;
    }

    return true;
}

/**
 * Compute full skill gap analytics across filtered internship applications
 * and compare them against the user's confirmed Personal Skill Profile.
 */
function analyzeSkillGaps({
    applications = [],
    profileSkills = [],
    prioritizedApplicationIds = [],
    filters = {}
} = {}) {
    const personalSkillLookup = buildPersonalSkillLookup(profileSkills);
    const prioritizedSet = new Set(
        (prioritizedApplicationIds || []).map(id => String(id))
    );

    const filteredApps = filterApplications(applications, filters);
    const breakdowns = filteredApps.map(app =>
        extractApplicationSkillBreakdown(app, personalSkillLookup)
    );

    const analyzedApps = breakdowns.filter(item => item.analyzed);
    const excludedApps = breakdowns
        .filter(item => !item.analyzed)
        .map(item => ({
            _id: item._id,
            company: item.company,
            role: item.role,
            status: item.status,
            reason: item.exclusionReason
        }));

    const analyzedCount = analyzedApps.length;
    const technicalLedger = new Map();
    const softLedger = new Map();
    const roleGroups = new Map();

    const softOverrideMap = new Map();

    for (const app of analyzedApps) {
        const appId = app._id || `${app.company}-${app.role}`;
        const isHighPriority = app.priority === "High";
        const isUserPrioritized = prioritizedSet.has(app._id);

        const recordTechSkill = (skillName, tier) => {
            const entry = getOrInitSkillEntry(
                technicalLedger,
                skillName,
                personalSkillLookup
            );
            if (tier === "required") entry.requiredAppIds.add(appId);
            if (tier === "preferred") entry.preferredAppIds.add(appId);
            if (tier === "inferred") entry.inferredAppIds.add(appId);
            entry.overallAppIds.add(appId);
            entry.sources.add(app.classificationSource);
            if (app.role) entry.roleNames.add(app.role);
            if (app.company) entry.companyNames.add(app.company);
            if (isHighPriority) entry.highPriorityAppIds.add(appId);
            if (isUserPrioritized) entry.prioritizedAppIds.add(appId);
        };

        for (const skill of app.requiredSkills) recordTechSkill(skill, "required");
        for (const skill of app.preferredSkills) recordTechSkill(skill, "preferred");
        for (const skill of app.inferredSkills) recordTechSkill(skill, "inferred");

        for (const softSkill of app.softSkills) {
            softOverrideMap.set(softSkill.toLowerCase(), "Soft Skills");
            const entry = getOrInitSkillEntry(
                softLedger,
                softSkill,
                personalSkillLookup,
                softOverrideMap
            );
            entry.overallAppIds.add(appId);
            entry.sources.add(app.classificationSource);
            if (app.role) entry.roleNames.add(app.role);
            if (app.company) entry.companyNames.add(app.company);
        }

        // Track role groupings
        const roleDisplay = app.role || "Unspecified Role";
        const roleKey = roleDisplay.toLowerCase();
        if (!roleGroups.has(roleKey)) {
            roleGroups.set(roleKey, {
                role: roleDisplay,
                analyzedApplications: 0,
                requiredSkillsMap: new Map(),
                preferredSkillsMap: new Map(),
                inferredSkillsMap: new Map()
            });
        }
        const roleBucket = roleGroups.get(roleKey);
        roleBucket.analyzedApplications += 1;

        for (const s of app.requiredSkills) {
            const key = s.toLowerCase();
            const existing = roleBucket.requiredSkillsMap.get(key) || {
                name: s,
                count: 0,
                matched: personalSkillLookup.has(key)
            };
            existing.count += 1;
            roleBucket.requiredSkillsMap.set(key, existing);
        }
        for (const s of app.preferredSkills) {
            const key = s.toLowerCase();
            const existing = roleBucket.preferredSkillsMap.get(key) || {
                name: s,
                count: 0,
                matched: personalSkillLookup.has(key)
            };
            existing.count += 1;
            roleBucket.preferredSkillsMap.set(key, existing);
        }
        for (const s of app.inferredSkills) {
            const key = s.toLowerCase();
            const existing = roleBucket.inferredSkillsMap.get(key) || {
                name: s,
                count: 0,
                matched: personalSkillLookup.has(key)
            };
            existing.count += 1;
            roleBucket.inferredSkillsMap.set(key, existing);
        }
    }

    const allTrackedSkills = [...technicalLedger.values()].map(entry => {
        const requiredCount = entry.requiredAppIds.size;
        const preferredCount = entry.preferredAppIds.size;
        const inferredCount = entry.inferredAppIds.size;
        const overallCount = entry.overallAppIds.size;

        let primaryRequirementTier = "Inferred";
        if (requiredCount > 0) {
            primaryRequirementTier = "Required";
        } else if (preferredCount > 0) {
            primaryRequirementTier = "Preferred";
        }

        return {
            name: entry.name,
            category: entry.category,
            matched: entry.matched,
            userProficiency: entry.userProficiency,
            requiredCount,
            preferredCount,
            inferredCount,
            overallCount,
            requiredDemandPercent: toPercentOrNull(requiredCount, analyzedCount),
            preferredDemandPercent: toPercentOrNull(preferredCount, analyzedCount),
            inferredDemandPercent: toPercentOrNull(inferredCount, analyzedCount),
            overallDemandPercent: toPercentOrNull(overallCount, analyzedCount),
            primaryRequirementTier,
            classificationSources: [...entry.sources],
            roles: [...entry.roleNames].sort(),
            companies: [...entry.companyNames].sort(),
            highPriorityCount: entry.highPriorityAppIds.size,
            userPrioritizedCount: entry.prioritizedAppIds.size,
            applicationIds: [...entry.overallAppIds]
        };
    });

    // Core KPI sets (unfiltered by skill-display subfilters so denominators stay exact)
    const uniqueRequired = allTrackedSkills.filter(s => s.requiredCount > 0);
    const matchingRequired = uniqueRequired.filter(s => s.matched);
    const missingRequired = uniqueRequired.filter(s => !s.matched);

    const uniquePreferred = allTrackedSkills.filter(s => s.preferredCount > 0);
    const matchingPreferred = uniquePreferred.filter(s => s.matched);
    const missingPreferred = uniquePreferred.filter(s => !s.matched);

    const uniqueInferred = allTrackedSkills.filter(s => s.inferredCount > 0);
    const matchingInferred = uniqueInferred.filter(s => s.matched);
    const missingInferred = uniqueInferred.filter(s => !s.matched);

    const requiredSkillCoverage = toPercentOrNull(
        matchingRequired.length,
        uniqueRequired.length
    );
    const preferredSkillCoverage = toPercentOrNull(
        matchingPreferred.length,
        uniquePreferred.length
    );
    const inferredSkillCoverage = toPercentOrNull(
        matchingInferred.length,
        uniqueInferred.length
    );

    const sortByDemand = (a, b) =>
        b.requiredCount - a.requiredCount ||
        b.overallCount - a.overallCount ||
        b.preferredCount - a.preferredCount ||
        a.name.localeCompare(b.name);

    const filteredDemandBySkill = allTrackedSkills
        .filter(skill => matchesSkillFilters(skill, filters))
        .sort(sortByDemand);

    const softSkillsList = [...softLedger.values()]
        .map(entry => {
            const count = entry.overallAppIds.size;
            return {
                name: entry.name,
                category: "Soft Skills",
                matched: entry.matched,
                userProficiency: entry.userProficiency,
                count,
                demandPercent: toPercentOrNull(count, analyzedCount),
                roles: [...entry.roleNames].sort(),
                companies: [...entry.companyNames].sort()
            };
        })
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    const matchedSoftSkills = softSkillsList.filter(s => s.matched);
    const missingSoftSkills = softSkillsList.filter(s => !s.matched);

    const demandByRole = [...roleGroups.values()]
        .map(group => {
            const reqSkills = [...group.requiredSkillsMap.values()]
                .map(item => ({
                    ...item,
                    demandPercent: toPercentOrNull(
                        item.count,
                        group.analyzedApplications
                    )
                }))
                .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

            const prefSkills = [...group.preferredSkillsMap.values()]
                .map(item => ({
                    ...item,
                    demandPercent: toPercentOrNull(
                        item.count,
                        group.analyzedApplications
                    )
                }))
                .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

            const reqMatched = reqSkills.filter(s => s.matched);
            const reqMissing = reqSkills.filter(s => !s.matched);

            return {
                role: group.role,
                analyzedApplications: group.analyzedApplications,
                uniqueRequiredCount: reqSkills.length,
                matchingRequiredCount: reqMatched.length,
                missingRequiredCount: reqMissing.length,
                requiredSkillCoverage: toPercentOrNull(
                    reqMatched.length,
                    reqSkills.length
                ),
                topRequiredSkills: reqSkills,
                topPreferredSkills: prefSkills,
                missingSkills: reqMissing.map(s => s.name)
            };
        })
        .sort(
            (a, b) =>
                b.analyzedApplications - a.analyzedApplications ||
                a.role.localeCompare(b.role)
        );

    const categoryMap = new Map();
    for (const category of SKILL_CATEGORIES) {
        categoryMap.set(category, {
            category,
            uniqueSkillsCount: 0,
            requiredCount: 0,
            preferredCount: 0,
            inferredCount: 0,
            matchedRequiredCount: 0,
            missingRequiredCount: 0,
            softCount: 0
        });
    }

    for (const skill of allTrackedSkills) {
        const bucket = categoryMap.get(skill.category) || categoryMap.get("Other Skills");
        bucket.uniqueSkillsCount += 1;
        if (skill.requiredCount > 0) {
            bucket.requiredCount += 1;
            if (skill.matched) bucket.matchedRequiredCount += 1;
            else bucket.missingRequiredCount += 1;
        }
        if (skill.preferredCount > 0) bucket.preferredCount += 1;
        if (skill.inferredCount > 0) bucket.inferredCount += 1;
    }

    for (const soft of softSkillsList) {
        const bucket = categoryMap.get("Soft Skills");
        bucket.uniqueSkillsCount += 1;
        bucket.softCount += 1;
    }

    const categoryBreakdown = [...categoryMap.values()]
        .filter(item => item.uniqueSkillsCount > 0)
        .map(item => ({
            ...item,
            requiredCoveragePercent: toPercentOrNull(
                item.matchedRequiredCount,
                item.requiredCount
            )
        }));

    // Build filtered gap subsets honoring skillCategory / matchFilter / requirementType
    const applyDisplayFilter = (skills, tier) =>
        skills
            .filter(skill => {
                if (
                    normalizeFilterText(filters.skillCategory) &&
                    normalizeFilterText(filters.skillCategory).toLowerCase() !== "all" &&
                    skill.category !== normalizeFilterText(filters.skillCategory)
                ) {
                    return false;
                }
                const reqFilter = normalizeFilterText(filters.requirementType).toLowerCase();
                if (reqFilter && reqFilter !== "all" && reqFilter !== tier) {
                    return false;
                }
                return true;
            })
            .sort(sortByDemand);

    const topMissingRequired = [...missingRequired].sort(sortByDemand);

    const filterMeta = buildFilterDescription(
        filters,
        applications.length,
        filteredApps.length
    );

    const filterOptions = {
        roles: [
            ...new Set(
                applications
                    .map(a => String(a.role || "").trim())
                    .filter(Boolean)
            )
        ].sort(),
        companies: [
            ...new Set(
                applications
                    .map(a => String(a.company || "").trim())
                    .filter(Boolean)
            )
        ].sort(),
        platforms: [
            ...new Set(
                applications.map(a => a.platform || "Other").filter(Boolean)
            )
        ].sort(),
        statuses: [
            "Applied",
            "Shortlisted",
            "Interview",
            "Selected",
            "Rejected"
        ],
        workModes: ["Remote", "Hybrid", "On-site", "Not specified"],
        priorities: ["High", "Medium", "Low"],
        categories: SKILL_CATEGORIES
    };

    return {
        summary: {
            totalApplications: applications.length,
            filteredApplicationsCount: filteredApps.length,
            internshipsAnalyzed: analyzedCount,
            excludedInternshipsCount: excludedApps.length,
            uniqueRequiredCount: uniqueRequired.length,
            matchingRequiredCount: matchingRequired.length,
            missingRequiredCount: missingRequired.length,
            uniquePreferredCount: uniquePreferred.length,
            matchingPreferredCount: matchingPreferred.length,
            missingPreferredCount: missingPreferred.length,
            uniqueInferredCount: uniqueInferred.length,
            matchingInferredCount: matchingInferred.length,
            missingInferredCount: missingInferred.length,
            requiredSkillCoverage,
            preferredSkillCoverage,
            inferredSkillCoverage,
            topMissingRequired: topMissingRequired.slice(0, 3).map(s => ({
                name: s.name,
                requiredCount: s.requiredCount,
                requiredDemandPercent: s.requiredDemandPercent,
                category: s.category
            })),
            isFilteredSubset: filterMeta.isFilteredSubset,
            activeFilterSummary: filterMeta.activeFilterSummary,
            marketScopeDisclaimer: MARKET_SCOPE_DISCLAIMER
        },
        excludedApplications: excludedApps,
        demandBySkill: filteredDemandBySkill,
        allTrackedSkills: [...allTrackedSkills].sort(sortByDemand),
        gaps: {
            matchingRequired: applyDisplayFilter(matchingRequired, "required"),
            missingRequired: applyDisplayFilter(missingRequired, "required"),
            matchingPreferred: applyDisplayFilter(matchingPreferred, "preferred"),
            missingPreferred: applyDisplayFilter(missingPreferred, "preferred"),
            inferredInformational: applyDisplayFilter(uniqueInferred, "inferred"),
            inferredOnlySkills: applyDisplayFilter(
                uniqueInferred.filter(
                    s => s.requiredCount === 0 && s.preferredCount === 0
                ),
                "inferred"
            )
        },
        softSkills: {
            totalUnique: softSkillsList.length,
            matchedCount: matchedSoftSkills.length,
            missingCount: missingSoftSkills.length,
            coveragePercent: toPercentOrNull(
                matchedSoftSkills.length,
                softSkillsList.length
            ),
            matched: matchedSoftSkills,
            missing: missingSoftSkills,
            skills: softSkillsList
        },
        demandByRole,
        categoryBreakdown,
        applicationBreakdowns: analyzedApps,
        filterOptions
    };
}

module.exports = {
    MARKET_SCOPE_DISCLAIMER,
    toPercentOrNull,
    buildPersonalSkillLookup,
    extractApplicationSkillBreakdown,
    computeApplicationSkillCompatibility,
    filterApplications,
    analyzeSkillGaps
};
