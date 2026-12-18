const { DEFAULT_WEIGHTS } = require("../models/RankingPreferences");
const {
    extractStipend,
    extractWorkMode,
    extractLocation
} = require("./jobDescriptionAnalyzerService");
const {
    computeApplicationSkillCompatibility
} = require("./skillGapService");

const DISCLAIMER =
    "Opportunity scores reflect transparent user-weighted alignment across available posting data. They are not predictions of hiring probability.";

const FACTOR_ORDER = [
    { key: "requiredSkills", label: "Required Skill Compatibility" },
    { key: "preferredSkills", label: "Preferred Skill Compatibility" },
    { key: "stipend", label: "Monthly Stipend" },
    { key: "roleRelevance", label: "Career Role Relevance" },
    { key: "workMode", label: "Work Mode Preference" },
    { key: "location", label: "Location Preference" }
];

// Transparent role keyword domains for deterministic role relevance matching
const ROLE_FAMILIES = {
    analytics_bi: [
        "data analyst",
        "business intelligence",
        "bi analyst",
        "bi developer",
        "business analyst",
        "analytics",
        "product analyst",
        "marketing analyst",
        "operations analyst",
        "reporting analyst",
        "sql analyst"
    ],
    data_science_ml: [
        "data scientist",
        "data science",
        "machine learning",
        "ml engineer",
        "ai engineer",
        "artificial intelligence",
        "deep learning",
        "nlp",
        "computer vision",
        "applied scientist",
        "research scientist"
    ],
    frontend: [
        "frontend",
        "front-end",
        "front end",
        "ui developer",
        "ui engineer",
        "react",
        "angular",
        "vue",
        "web developer",
        "mobile developer",
        "flutter",
        "react native",
        "ios developer",
        "android developer"
    ],
    backend: [
        "backend",
        "back-end",
        "back end",
        "api developer",
        "node",
        "django",
        "fastapi",
        "spring boot",
        "server engineer"
    ],
    fullstack_sde: [
        "full stack",
        "full-stack",
        "fullstack",
        "software developer",
        "software engineer",
        "sde",
        "mern",
        "application developer",
        "web engineer"
    ],
    cloud_devops: [
        "devops",
        "cloud",
        "sre",
        "site reliability",
        "platform engineer",
        "infrastructure"
    ],
    qa_testing: [
        "qa",
        "quality assurance",
        "tester",
        "test engineer",
        "sdet",
        "automation engineer",
        "software testing"
    ],
    security: [
        "security",
        "cybersecurity",
        "infosec",
        "appsec",
        "soc analyst"
    ]
};

const ADJACENT_ROLE_FAMILIES = {
    analytics_bi: new Set(["data_science_ml"]),
    data_science_ml: new Set(["analytics_bi", "backend"]),
    frontend: new Set(["fullstack_sde"]),
    backend: new Set(["fullstack_sde", "cloud_devops", "data_science_ml"]),
    fullstack_sde: new Set(["frontend", "backend", "qa_testing"]),
    cloud_devops: new Set(["backend", "security"]),
    qa_testing: new Set(["fullstack_sde"]),
    security: new Set(["cloud_devops"])
};

const CITY_ALIASES = {
    bangalore: "bengaluru",
    bengaluru: "bengaluru",
    bombay: "mumbai",
    mumbai: "mumbai",
    gurugram: "gurgaon",
    gurgaon: "gurgaon",
    "new delhi": "delhi",
    delhi: "delhi",
    ncr: "delhi",
    madras: "chennai",
    chennai: "chennai",
    calcutta: "kolkata",
    kolkata: "kolkata",
    poona: "pune",
    pune: "pune",
    hyderabad: "hyderabad",
    noida: "noida",
    ahmedabad: "ahmedabad"
};

const REMOTE_GENERIC_LOCATIONS = new Set([
    "remote",
    "anywhere",
    "work from home",
    "wfh",
    "india",
    "pan india",
    "anywhere in india",
    "flexible",
    "distributed"
]);

function round2(value) {
    return Math.round(value * 100) / 100;
}

function normalizeWeights(rawWeights = {}) {
    const merged = {
        requiredSkills: Number(
            rawWeights.requiredSkills ?? DEFAULT_WEIGHTS.requiredSkills
        ),
        preferredSkills: Number(
            rawWeights.preferredSkills ?? DEFAULT_WEIGHTS.preferredSkills
        ),
        stipend: Number(rawWeights.stipend ?? DEFAULT_WEIGHTS.stipend),
        roleRelevance: Number(
            rawWeights.roleRelevance ?? DEFAULT_WEIGHTS.roleRelevance
        ),
        workMode: Number(rawWeights.workMode ?? DEFAULT_WEIGHTS.workMode),
        location: Number(rawWeights.location ?? DEFAULT_WEIGHTS.location)
    };

    for (const key of Object.keys(merged)) {
        if (!Number.isFinite(merged[key]) || merged[key] < 0) {
            merged[key] = 0;
        }
    }

    const rawWeightSum = Object.values(merged).reduce((sum, v) => sum + v, 0);
    if (rawWeightSum <= 0) {
        return {
            normalizedWeights: {
                requiredSkills: 0,
                preferredSkills: 0,
                stipend: 0,
                roleRelevance: 0,
                workMode: 0,
                location: 0
            },
            rawWeightSum: 0,
            allZeroWeights: true
        };
    }

    const normalizedWeights = {};
    for (const key of Object.keys(merged)) {
        normalizedWeights[key] = (merged[key] / rawWeightSum) * 100;
    }

    return {
        normalizedWeights,
        rawWeightSum,
        allZeroWeights: false
    };
}

function cleanRoleText(role) {
    return String(role || "")
        .toLowerCase()
        .replace(/\(.*?\)/g, " ")
        .replace(/[^a-z0-9+#/.\s-]/g, " ")
        .replace(/\b(?:summer|winter|spring|fall|20\d{2}|co-?op)\b/gi, " ")
        .replace(/\b(?:internships?|interns?|trainees?|apprentices?)\b/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function detectRoleFamilies(normalizedText) {
    const matched = new Set();
    for (const [family, keywords] of Object.entries(ROLE_FAMILIES)) {
        if (keywords.some(kw => normalizedText.includes(kw))) {
            matched.add(family);
        }
    }
    return matched;
}

function scoreSingleTargetRole(appRoleRaw, targetRoleRaw) {
    const appCore = cleanRoleText(appRoleRaw);
    const targetCore = cleanRoleText(targetRoleRaw);

    if (!appCore || !targetCore) {
        return { score: 0, tierLabel: "Weak match", reason: "Role title too brief to compare." };
    }

    if (appCore === targetCore) {
        return {
            score: 100,
            tierLabel: "Strong exact match",
            reason: `Normalized title "${appRoleRaw}" exactly matches target role "${targetRoleRaw}".`
        };
    }

    if (appCore.includes(targetCore) || targetCore.includes(appCore)) {
        return {
            score: 90,
            tierLabel: "Strong match",
            reason: `Role "${appRoleRaw}" directly matches target phrase "${targetRoleRaw}".`
        };
    }

    const appFamilies = detectRoleFamilies(appCore);
    const targetFamilies = detectRoleFamilies(targetCore);

    for (const fam of appFamilies) {
        if (targetFamilies.has(fam)) {
            return {
                score: 75,
                tierLabel: "Related match",
                reason: `"${appRoleRaw}" belongs to the same role keyword group as "${targetRoleRaw}".`
            };
        }
    }

    for (const appFam of appFamilies) {
        for (const targetFam of targetFamilies) {
            if (ADJACENT_ROLE_FAMILIES[targetFam]?.has(appFam)) {
                return {
                    score: 55,
                    tierLabel: "Partially related",
                    reason: `"${appRoleRaw}" is in an adjacent technical domain to "${targetRoleRaw}".`
                };
            }
        }
    }

    const genericStop = new Set(["developer", "engineer", "associate", "specialist", "lead", "junior", "senior"]);
    const appTokens = appCore.split(" ").filter(t => t.length > 2 && !genericStop.has(t));
    const targetTokens = new Set(targetCore.split(" ").filter(t => t.length > 2 && !genericStop.has(t)));
    const overlap = appTokens.filter(t => targetTokens.has(t));

    if (overlap.length > 0 && targetTokens.size > 0) {
        const score = Math.min(45, Math.round((overlap.length / targetTokens.size) * 45));
        return {
            score,
            tierLabel: "Partial keyword overlap",
            reason: `Shares keyword(s) (${overlap.join(", ")}) with target "${targetRoleRaw}".`
        };
    }

    return {
        score: 0,
        tierLabel: "Weak match",
        reason: `"${appRoleRaw}" does not match keyword rules for "${targetRoleRaw}".`
    };
}

function scoreRoleRelevanceFactor(application, targetRoles = []) {
    const appRole = String(application?.role || "").trim();
    const cleanedTargets = (targetRoles || [])
        .map(r => String(r || "").trim())
        .filter(Boolean);

    if (cleanedTargets.length === 0) {
        return {
            score: null,
            available: false,
            tierLabel: "Unavailable",
            matchedTargetRole: null,
            reason: "No target roles configured in Preferences or Skill Profile."
        };
    }

    if (!appRole) {
        return {
            score: null,
            available: false,
            tierLabel: "Unavailable",
            matchedTargetRole: null,
            reason: "Internship role title is missing."
        };
    }

    let best = null;
    for (const target of cleanedTargets) {
        const evaluation = scoreSingleTargetRole(appRole, target);
        if (!best || evaluation.score > best.score) {
            best = { ...evaluation, matchedTargetRole: target };
        }
    }

    return {
        score: best.score,
        available: true,
        tierLabel: best.tierLabel,
        matchedTargetRole: best.matchedTargetRole,
        reason: best.reason
    };
}

function scoreStipendFactor(application, preferences = {}) {
    const preferredCurrency = preferences.preferredCurrency || "₹";
    const desiredStipend =
        preferences.desiredStipend !== null &&
        preferences.desiredStipend !== undefined &&
        preferences.desiredStipend !== ""
            ? Number(preferences.desiredStipend)
            : null;
    const minAcceptableStipend =
        preferences.minAcceptableStipend !== null &&
        preferences.minAcceptableStipend !== undefined &&
        preferences.minAcceptableStipend !== ""
            ? Number(preferences.minAcceptableStipend)
            : null;

    const details = application?.structuredJobDetails || {};
    const jd = String(application?.jobDescription || "");
    const rawAppStipend =
        typeof application?.stipend === "number" && Number.isFinite(application.stipend)
            ? application.stipend
            : 0;
    const notesText = String(application?.notes || "");
    const stipendText = String(details.stipendText || "").trim();

    const jdStipend = jd ? extractStipend(jd) : { type: "missing" };

    // Determine compensation semantics cleanly (never confuse missing stipend with unpaid 0 or annual CTC)
    const explicitUnpaidEvidence =
        /\bunpaid\b/i.test(stipendText) ||
        jdStipend.type === "unpaid" ||
        /\bunpaid\b/i.test(notesText);

    let minMonthly = null;
    let maxMonthly = null;
    let currency = preferredCurrency;
    let stipendStatus = "unknown";
    let displayText = "Not specified";

    if (
        typeof details.stipendMin === "number" &&
        details.stipendMin > 0
    ) {
        minMonthly = details.stipendMin;
        maxMonthly =
            typeof details.stipendMax === "number" &&
            details.stipendMax >= minMonthly
                ? details.stipendMax
                : minMonthly;
        currency = stipendText.includes("$")
            ? "$"
            : stipendText.includes("€")
            ? "€"
            : "₹";
        stipendStatus = "monthly";
        displayText =
            stipendText ||
            (minMonthly === maxMonthly
                ? `${currency}${minMonthly.toLocaleString("en-IN")} / month`
                : `${currency}${minMonthly.toLocaleString("en-IN")} - ${currency}${maxMonthly.toLocaleString("en-IN")} / month`);
    } else if (jdStipend.type === "monthly" && jdStipend.minMonthly > 0) {
        minMonthly = jdStipend.minMonthly;
        maxMonthly = jdStipend.maxMonthly;
        currency = jdStipend.currency || "₹";
        stipendStatus = "monthly";
        displayText = jdStipend.formattedText;
    } else if (rawAppStipend > 0) {
        minMonthly = rawAppStipend;
        maxMonthly = rawAppStipend;
        currency = stipendText.includes("$")
            ? "$"
            : stipendText.includes("€")
            ? "€"
            : "₹";
        stipendStatus = "monthly";
        displayText =
            stipendText ||
            `${currency}${minMonthly.toLocaleString("en-IN")} / month`;
    } else if (explicitUnpaidEvidence) {
        minMonthly = 0;
        maxMonthly = 0;
        currency = preferredCurrency;
        stipendStatus = "unpaid";
        displayText = "Unpaid (Confirmed 0 / month)";
    } else if (
        jdStipend.type === "annual_excluded" ||
        jdStipend.type === "ambiguous"
    ) {
        stipendStatus = "unavailable";
        displayText = jdStipend.formattedText || "Unverified / Annual figure";
        return {
            score: null,
            available: false,
            stipendStatus,
            minMonthly: null,
            maxMonthly: null,
            currency: jdStipend.currency || null,
            displayText,
            belowMinimum: false,
            reason:
                jdStipend.note ||
                "Annual CTC or ambiguous stipend cannot be scored as a monthly internship stipend."
        };
    }

    if (stipendStatus === "unknown") {
        return {
            score: null,
            available: false,
            stipendStatus: "unknown",
            minMonthly: null,
            maxMonthly: null,
            currency: null,
            displayText: "Unknown / Not specified",
            belowMinimum: false,
            reason:
                "Monthly stipend is unknown (not treated as confirmed unpaid)."
        };
    }

    if (currency && currency !== preferredCurrency) {
        return {
            score: null,
            available: false,
            stipendStatus: "incomparable_currency",
            minMonthly,
            maxMonthly,
            currency,
            displayText,
            belowMinimum: false,
            reason: `Stipend currency (${currency}) differs from your desired stipend currency (${preferredCurrency}), so it is marked unavailable.`
        };
    }

    const belowMinimum =
        minAcceptableStipend !== null &&
        minAcceptableStipend > 0 &&
        minMonthly < minAcceptableStipend;

    if (!desiredStipend || desiredStipend <= 0) {
        return {
            score: null,
            available: false,
            stipendStatus,
            minMonthly,
            maxMonthly,
            currency,
            displayText,
            belowMinimum,
            reason:
                "Desired monthly stipend is not configured or is zero; stipend scoring is unavailable."
        };
    }

    const rawRatioScore = (minMonthly / desiredStipend) * 100;
    const score = Math.round(Math.min(100, Math.max(0, rawRatioScore)));

    const rangeNote =
        maxMonthly > minMonthly
            ? ` (using guaranteed floor ${currency}${minMonthly.toLocaleString(
                  "en-IN"
              )} from range ${displayText})`
            : "";

    return {
        score,
        available: true,
        stipendStatus,
        minMonthly,
        maxMonthly,
        currency,
        displayText,
        belowMinimum,
        reason:
            stipendStatus === "unpaid"
                ? `Explicitly unpaid (0 vs desired ${preferredCurrency}${desiredStipend.toLocaleString(
                      "en-IN"
                  )}/mo).`
                : `Guaranteed monthly stipend ${currency}${minMonthly.toLocaleString(
                      "en-IN"
                  )} / desired ${preferredCurrency}${desiredStipend.toLocaleString(
                      "en-IN"
                  )}${rangeNote}.${
                      belowMinimum
                          ? ` Flagged below your minimum acceptable threshold (${preferredCurrency}${minAcceptableStipend.toLocaleString(
                                "en-IN"
                            )}).`
                          : ""
                  }`
    };
}

function resolveEffectiveWorkMode(application) {
    const raw = application?.workMode || "Not specified";
    if (raw && raw !== "Not specified") {
        return raw;
    }
    if (application?.jobDescription) {
        return extractWorkMode(application.jobDescription);
    }
    return "Not specified";
}

function scoreWorkModeFactor(application, preferences = {}) {
    const effectiveMode = resolveEffectiveWorkMode(application);
    const preferredModes = Array.isArray(preferences.preferredWorkModes)
        ? preferences.preferredWorkModes.filter(Boolean)
        : [];

    if (effectiveMode === "Not specified") {
        return {
            score: null,
            available: false,
            effectiveMode,
            reason: "Work mode is not specified for this internship."
        };
    }

    if (preferredModes.length === 0) {
        return {
            score: null,
            available: false,
            effectiveMode,
            reason: "No preferred work modes configured in Ranking Preferences."
        };
    }

    if (preferredModes.includes(effectiveMode)) {
        return {
            score: 100,
            available: true,
            effectiveMode,
            reason: `${effectiveMode} matches your preferred work modes (${preferredModes.join(
                ", "
            )}).`
        };
    }

    // Hybrid bridges Remote and On-site partially
    const isPartialMatch =
        effectiveMode === "Hybrid" || preferredModes.includes("Hybrid");
    if (isPartialMatch) {
        return {
            score: 50,
            available: true,
            effectiveMode,
            reason: `${effectiveMode} partially matches your work mode preferences (${preferredModes.join(
                ", "
            )}).`
        };
    }

    return {
        score: 0,
        available: true,
        effectiveMode,
        reason: `${effectiveMode} conflicts with your preferred work modes (${preferredModes.join(
            ", "
        )}).`
    };
}

function normalizeCityToken(rawCity) {
    const cleaned = String(rawCity || "")
        .toLowerCase()
        .replace(/[^a-z\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    for (const [alias, canonical] of Object.entries(CITY_ALIASES)) {
        if (cleaned.includes(alias)) {
            return canonical;
        }
    }

    return cleaned;
}

function resolveEffectiveLocation(application) {
    const structuredLoc = String(
        application?.structuredJobDetails?.location || ""
    ).trim();
    if (structuredLoc) return structuredLoc;

    if (application?.jobDescription) {
        return extractLocation(application.jobDescription) || "";
    }
    return "";
}

function scoreLocationFactor(application, preferences = {}, effectiveMode = "Not specified") {
    const effectiveLocation = resolveEffectiveLocation(application);
    const preferredCities = Array.isArray(preferences.preferredCities)
        ? preferences.preferredCities.map(c => String(c || "").trim()).filter(Boolean)
        : [];
    const willingToRelocate =
        preferences.willingToRelocate === undefined
            ? true
            : Boolean(preferences.willingToRelocate);

    const lowerLoc = effectiveLocation.toLowerCase();
    const isGenericRemoteLoc =
        !lowerLoc || REMOTE_GENERIC_LOCATIONS.has(lowerLoc) || lowerLoc.startsWith("remote");

    const cityMatchesPreferred =
        preferredCities.length > 0 &&
        Boolean(effectiveLocation) &&
        preferredCities.some(prefCity => {
            const prefNorm = normalizeCityToken(prefCity);
            const appNorm = normalizeCityToken(effectiveLocation);
            return (
                prefNorm &&
                appNorm &&
                (appNorm.includes(prefNorm) || prefNorm.includes(appNorm))
            );
        });

    if (effectiveMode === "Remote") {
        if (isGenericRemoteLoc || cityMatchesPreferred || preferredCities.length === 0) {
            return {
                score: 100,
                available: true,
                effectiveLocation: effectiveLocation || "Remote",
                reason:
                    "Remote internship requires no office relocation and has no conflicting location constraint."
            };
        }
        // Remote posting still lists a specific non-matching hub city
        return {
            score: willingToRelocate ? 80 : 50,
            available: true,
            effectiveLocation,
            reason: willingToRelocate
                ? `Remote role mentions base location (${effectiveLocation}); compatible with relocation flexibility.`
                : `Remote role lists hub city (${effectiveLocation}) outside preferred cities.`
        };
    }

    if (!effectiveLocation) {
        return {
            score: null,
            available: false,
            effectiveLocation: "",
            reason: "Office location is not specified for this internship."
        };
    }

    if (cityMatchesPreferred) {
        return {
            score: 100,
            available: true,
            effectiveLocation,
            reason: `Location (${effectiveLocation}) matches your preferred city.`
        };
    }

    if (preferredCities.length === 0) {
        return {
            score: null,
            available: false,
            effectiveLocation,
            reason:
                "No preferred cities configured to evaluate against this office location."
        };
    }

    return {
        score: willingToRelocate ? 50 : 0,
        available: true,
        effectiveLocation,
        reason: willingToRelocate
            ? `Location (${effectiveLocation}) differs from preferred cities (${preferredCities.join(
                  ", "
              )}), scored 50 with willingness to relocate enabled.`
            : `Location (${effectiveLocation}) conflicts with preferred cities (${preferredCities.join(
                  ", "
              )}) and relocation is turned off.`
    };
}

/**
 * Compute normalized weighted sum, available weight, overall compatibility score,
 * and Data Completeness % cleanly according to transparent Ranking formulas.
 */
function calculateWeightedScore(factorMap, rawWeights = DEFAULT_WEIGHTS) {
    const { normalizedWeights, rawWeightSum, allZeroWeights } =
        normalizeWeights(rawWeights);

    let weightedNumerator = 0;
    let availableWeight = 0;
    let availableFactorCount = 0;

    const factorBreakdown = FACTOR_ORDER.map(({ key, label }) => {
        const factor = factorMap[key] || {
            score: null,
            available: false,
            reason: "Not evaluated."
        };
        const configuredWeight = round2(normalizedWeights[key] || 0);
        const isAvailable =
            factor.score !== null &&
            factor.score !== undefined &&
            Number.isFinite(Number(factor.score));
        const normalizedScore = isAvailable ? Number(factor.score) : null;

        let contribution = null;
        if (isAvailable && !allZeroWeights) {
            contribution = round2((normalizedScore * normalizedWeights[key]) / 100);
            weightedNumerator += (normalizedScore * normalizedWeights[key]) / 100;
            availableWeight += normalizedWeights[key];
            if (normalizedWeights[key] > 0) {
                availableFactorCount += 1;
            }
        }

        return {
            factorKey: key,
            factor: label,
            rawScore: normalizedScore,
            configuredWeight,
            weightedContribution: contribution,
            available: isAvailable,
            reason: factor.reason || ""
        };
    });

    if (allZeroWeights) {
        return {
            overallScore: null,
            rawComputedScore: null,
            dataCompleteness: 0,
            weightedNumerator: 0,
            availableWeight: 0,
            configuredWeightSum: 0,
            rawWeightSum,
            availableFactorCount: 0,
            evaluationTier: "insufficient_data",
            factorBreakdown,
            tierExplanation:
                "All factor weights are set to zero. Increase at least one weight or reset defaults to rank."
        };
    }

    const roundedNumerator = round2(weightedNumerator);
    const roundedAvailableWeight = round2(availableWeight);
    const dataCompleteness = Math.round(roundedAvailableWeight);

    const rawComputedScore =
        roundedAvailableWeight <= 0
            ? null
            : Math.round((weightedNumerator / availableWeight) * 100);

    let evaluationTier = "insufficient_data";
    let overallScore = null;
    let tierExplanation = "";

    if (rawComputedScore === null || dataCompleteness < 35) {
        evaluationTier = "insufficient_data";
        overallScore = null;
        tierExplanation = `Insufficient Data (${dataCompleteness}% weighted factor coverage): below the 35% minimum completeness required to compute a reliable rank.`;
    } else if (dataCompleteness < 85) {
        evaluationTier = "partially_evaluated";
        overallScore = rawComputedScore;
        tierExplanation = `Partially Evaluated (${dataCompleteness}% data completeness; normalized over available weights).`;
    } else {
        evaluationTier = "fully_evaluated";
        overallScore = rawComputedScore;
        tierExplanation = `Fully Evaluated (${dataCompleteness}% data completeness across configured factors).`;
    }

    return {
        overallScore,
        rawComputedScore,
        dataCompleteness,
        weightedNumerator: roundedNumerator,
        availableWeight: roundedAvailableWeight,
        configuredWeightSum: 100,
        rawWeightSum,
        availableFactorCount,
        evaluationTier,
        factorBreakdown,
        tierExplanation
    };
}

function getCalendarDayDifference(deadlineValue, referenceNow = new Date()) {
    if (!deadlineValue) return null;
    const rawStr = String(deadlineValue).trim();
    let deadlineUtcDay;

    const plainMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(rawStr);
    if (plainMatch) {
        deadlineUtcDay = Math.floor(
            Date.UTC(
                Number(plainMatch[1]),
                Number(plainMatch[2]) - 1,
                Number(plainMatch[3])
            ) / 86400000
        );
    } else {
        const d = new Date(rawStr);
        if (Number.isNaN(d.getTime())) return null;
        deadlineUtcDay = Math.floor(
            Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000
        );
    }

    const todayUtcDay = Math.floor(
        Date.UTC(
            referenceNow.getFullYear(),
            referenceNow.getMonth(),
            referenceNow.getDate()
        ) / 86400000
    );

    return deadlineUtcDay - todayUtcDay;
}

function buildOpportunityRecommendations({
    application,
    skillCompat,
    stipendInfo,
    workModeInfo,
    locationInfo,
    completeness,
    preferences,
    referenceNow
}) {
    const recs = [];

    if (skillCompat.requiredScore !== null && skillCompat.requiredScore >= 75) {
        recs.push({
            type: "strong_skill_match",
            priority: "high",
            text: `Strong skill match (${skillCompat.requiredScore}% required compatibility): consider prioritizing this application.`
        });
    }

    if (skillCompat.missingRequired.length > 0) {
        const preview = skillCompat.missingRequired.slice(0, 3).join(", ");
        recs.push({
            type: "missing_skills",
            priority: "medium",
            text: `Missing required ${preview} skill${
                skillCompat.missingRequired.length > 1 ? "s" : ""
            }: review your Learning Roadmap.`
        });
    }

    const daysLeft = getCalendarDayDifference(application.deadline, referenceNow);
    if (
        daysLeft !== null &&
        application.status !== "Rejected" &&
        application.status !== "Selected"
    ) {
        if (daysLeft < 0) {
            recs.push({
                type: "deadline_overdue",
                priority: "high",
                text: `Application deadline passed ${Math.abs(daysLeft)} day${
                    Math.abs(daysLeft) === 1 ? "" : "s"
                } ago — update status or check if still open.`
            });
        } else if (daysLeft <= 7) {
            recs.push({
                type: "upcoming_deadline",
                priority: "high",
                text: `Upcoming deadline (${
                    daysLeft === 0 ? "due today" : `in ${daysLeft} days`
                }): complete the application or assessment soon.`
            });
        }
    }

    if (stipendInfo.belowMinimum) {
        recs.push({
            type: "stipend_below_min",
            priority: "medium",
            text: `Stipend (${stipendInfo.displayText}) is below your minimum acceptable threshold (${preferences.preferredCurrency || "₹"}${Number(
                preferences.minAcceptableStipend
            ).toLocaleString("en-IN")}): review compensation expectations.`
        });
    }

    if (!skillCompat.analyzed || completeness < 60) {
        recs.push({
            type: "incomplete_info",
            priority: "medium",
            text: "Job description or structured details missing: add structured job information for more reliable ranking."
        });
    }

    if (workModeInfo.score === 0) {
        recs.push({
            type: "work_mode_conflict",
            priority: "low",
            text: `Work mode (${workModeInfo.effectiveMode}) conflicts with your preferred work modes.`
        });
    }

    if (locationInfo.score === 0) {
        recs.push({
            type: "location_conflict",
            priority: "low",
            text: `Location (${locationInfo.effectiveLocation}) conflicts with your preferred cities without relocation.`
        });
    }

    if (recs.length === 0) {
        recs.push({
            type: "balanced_opportunity",
            priority: "low",
            text: "Balanced alignment across evaluated factors; review resume match before applying."
        });
    }

    return recs;
}

function evaluateSingleOpportunity(
    application,
    {
        profileSkills = [],
        preferences = {},
        latestResumeAnalysis = null,
        referenceNow = new Date()
    } = {}
) {
    const skillCompat = computeApplicationSkillCompatibility(
        application,
        profileSkills
    );
    const stipendInfo = scoreStipendFactor(application, preferences);
    const roleInfo = scoreRoleRelevanceFactor(
        application,
        preferences.targetRoles || []
    );
    const workModeInfo = scoreWorkModeFactor(application, preferences);
    const locationInfo = scoreLocationFactor(
        application,
        preferences,
        workModeInfo.effectiveMode
    );

    const factorMap = {
        requiredSkills: {
            score: skillCompat.requiredScore,
            available: skillCompat.requiredScore !== null,
            reason:
                skillCompat.requiredScore === null
                    ? "Unavailable — no explicitly required technical skills identified (inferred skills remain informational)."
                    : `Matched ${skillCompat.matchedRequired.length} of ${
                          skillCompat.matchedRequired.length +
                          skillCompat.missingRequired.length
                      } required skill(s) (${skillCompat.requiredScore}%).`
        },
        preferredSkills: {
            score: skillCompat.preferredScore,
            available: skillCompat.preferredScore !== null,
            reason:
                skillCompat.preferredScore === null
                    ? "Unavailable — no preferred technical skills listed."
                    : `Matched ${skillCompat.matchedPreferred.length} of ${
                          skillCompat.matchedPreferred.length +
                          skillCompat.missingPreferred.length
                      } preferred skill(s) (${skillCompat.preferredScore}%).`
        },
        stipend: {
            score: stipendInfo.score,
            available: stipendInfo.available,
            reason: stipendInfo.reason
        },
        roleRelevance: {
            score: roleInfo.score,
            available: roleInfo.available,
            reason: roleInfo.reason
        },
        workMode: {
            score: workModeInfo.score,
            available: workModeInfo.available,
            reason: workModeInfo.reason
        },
        location: {
            score: locationInfo.score,
            available: locationInfo.available,
            reason: locationInfo.reason
        }
    };

    const weighted = calculateWeightedScore(
        factorMap,
        preferences.weights || DEFAULT_WEIGHTS
    );

    const recommendations = buildOpportunityRecommendations({
        application,
        skillCompat,
        stipendInfo,
        workModeInfo,
        locationInfo,
        completeness: weighted.dataCompleteness,
        preferences,
        referenceNow
    });

    const rankingSummaryParts = weighted.factorBreakdown
        .filter(f => f.available)
        .map(f => `${f.factor}: ${f.rawScore}% (w=${f.configuredWeight}%)`);

    const rankingExplanation =
        weighted.overallScore === null
            ? weighted.tierExplanation
            : `Overall Score ${weighted.overallScore}% = (${weighted.weightedNumerator} weighted pts / ${weighted.availableWeight} available weight × 100). ${weighted.tierExplanation} Factors: ${rankingSummaryParts.join("; ")}.`;

    return {
        applicationId: String(application._id || ""),
        company: String(application.company || "Unknown Company").trim(),
        role: String(application.role || "Unknown Role").trim(),
        status: application.status || "Applied",
        platform: application.platform || "Other",
        workMode: workModeInfo.effectiveMode,
        location: locationInfo.effectiveLocation || "Not specified",
        priority: application.priority || "Medium",
        appliedDate: application.appliedDate || null,
        deadline: application.deadline || null,
        deadlineDaysRemaining: getCalendarDayDifference(
            application.deadline,
            referenceNow
        ),
        applicationLink: application.applicationLink || "",
        hasJobDescription: Boolean(
            String(application.jobDescription || "").trim()
        ),
        hasStructuredDetails: Boolean(application.structuredJobDetails),
        classificationSource: skillCompat.classificationSource,

        overallScore: weighted.overallScore,
        rawComputedScore: weighted.rawComputedScore,
        dataCompleteness: weighted.dataCompleteness,
        evaluationTier: weighted.evaluationTier,
        weightedNumerator: weighted.weightedNumerator,
        availableWeight: weighted.availableWeight,
        configuredWeightSum: weighted.configuredWeightSum,

        requiredSkillCoverage: skillCompat.requiredScore,
        preferredSkillCoverage: skillCompat.preferredScore,
        inferredSkillCoverage: skillCompat.inferredScore,
        matchingRequiredSkills: skillCompat.matchedRequired,
        missingRequiredSkills: skillCompat.missingRequired,
        matchingPreferredSkills: skillCompat.matchedPreferred,
        missingPreferredSkills: skillCompat.missingPreferred,
        inferredSkills: [
            ...skillCompat.matchedInferred,
            ...skillCompat.missingInferred
        ],
        softSkills: skillCompat.softSkills,

        stipend: {
            status: stipendInfo.stipendStatus,
            minMonthly: stipendInfo.minMonthly,
            maxMonthly: stipendInfo.maxMonthly,
            currency: stipendInfo.currency,
            displayText: stipendInfo.displayText,
            belowMinimum: Boolean(stipendInfo.belowMinimum),
            score: stipendInfo.score
        },

        roleRelevance: {
            score: roleInfo.score,
            tierLabel: roleInfo.tierLabel,
            matchedTargetRole: roleInfo.matchedTargetRole,
            reason: roleInfo.reason
        },

        workModeDetail: {
            mode: workModeInfo.effectiveMode,
            score: workModeInfo.score,
            reason: workModeInfo.reason
        },

        locationDetail: {
            location: locationInfo.effectiveLocation || "Not specified",
            score: locationInfo.score,
            reason: locationInfo.reason
        },

        resumeReference: latestResumeAnalysis
            ? {
                  analysisId: String(latestResumeAnalysis._id || ""),
                  skillMatchScore: latestResumeAnalysis.skillMatchScore,
                  documentSimilarityScore:
                      latestResumeAnalysis.documentSimilarityScore,
                  resumeLabel: latestResumeAnalysis.resumeLabel || "Resume",
                  createdAt: latestResumeAnalysis.createdAt || null
              }
            : null,

        factorBreakdown: weighted.factorBreakdown,
        rankingExplanation,
        recommendations
    };
}

function compareByWeightedStrategy(a, b) {
    const aEval = a.evaluationTier !== "insufficient_data" ? 1 : 0;
    const bEval = b.evaluationTier !== "insufficient_data" ? 1 : 0;
    if (aEval !== bEval) return bEval - aEval;

    const aScore = a.overallScore ?? -1;
    const bScore = b.overallScore ?? -1;
    if (aScore !== bScore) return bScore - aScore;

    if (a.dataCompleteness !== b.dataCompleteness) {
        return b.dataCompleteness - a.dataCompleteness;
    }

    const aReq = a.requiredSkillCoverage ?? -1;
    const bReq = b.requiredSkillCoverage ?? -1;
    if (aReq !== bReq) return bReq - aReq;

    return a.applicationId.localeCompare(b.applicationId);
}

function compareByDisplaySort(a, b, sortBy = "overall_score") {
    switch (sortBy) {
        case "required_skills": {
            const aVal = a.requiredSkillCoverage ?? -1;
            const bVal = b.requiredSkillCoverage ?? -1;
            if (aVal !== bVal) return bVal - aVal;
            return compareByWeightedStrategy(a, b);
        }
        case "stipend": {
            const aComparable =
                a.stipend.status === "monthly" || a.stipend.status === "unpaid";
            const bComparable =
                b.stipend.status === "monthly" || b.stipend.status === "unpaid";
            if (aComparable !== bComparable) return bComparable ? 1 : -1;
            const aVal = a.stipend.minMonthly ?? -1;
            const bVal = b.stipend.minMonthly ?? -1;
            if (aVal !== bVal) return bVal - aVal;
            return compareByWeightedStrategy(a, b);
        }
        case "completeness": {
            if (a.dataCompleteness !== b.dataCompleteness) {
                return b.dataCompleteness - a.dataCompleteness;
            }
            return compareByWeightedStrategy(a, b);
        }
        case "deadline": {
            const aTime = a.deadline ? new Date(a.deadline).getTime() : Number.POSITIVE_INFINITY;
            const bTime = b.deadline ? new Date(b.deadline).getTime() : Number.POSITIVE_INFINITY;
            if (aTime !== bTime) return aTime - bTime;
            return compareByWeightedStrategy(a, b);
        }
        case "recent": {
            const aTime = a.appliedDate ? new Date(a.appliedDate).getTime() : 0;
            const bTime = b.appliedDate ? new Date(b.appliedDate).getTime() : 0;
            if (aTime !== bTime) return bTime - aTime;
            return compareByWeightedStrategy(a, b);
        }
        case "overall_score":
        default:
            return compareByWeightedStrategy(a, b);
    }
}

function matchesRankingFilters(item, filters = {}) {
    const company = String(filters.company || "").trim().toLowerCase();
    if (company && company !== "all") {
        if (!item.company.toLowerCase().includes(company)) return false;
    }

    const role = String(filters.role || "").trim().toLowerCase();
    if (role && role !== "all") {
        if (!item.role.toLowerCase().includes(role)) return false;
    }

    const platform = String(filters.platform || "").trim();
    if (platform && platform.toLowerCase() !== "all") {
        if (item.platform !== platform) return false;
    }

    const status = String(filters.status || "").trim();
    if (status && status.toLowerCase() !== "all") {
        if (item.status !== status) return false;
    }

    const workMode = String(filters.workMode || "").trim();
    if (workMode && workMode.toLowerCase() !== "all") {
        if (item.workMode !== workMode) return false;
    }

    const location = String(filters.location || "").trim().toLowerCase();
    if (location && location !== "all") {
        if (!item.location.toLowerCase().includes(location)) return false;
    }

    const priority = String(filters.priority || "").trim();
    if (priority && priority.toLowerCase() !== "all") {
        if (item.priority !== priority) return false;
    }

    if (
        filters.minStipend !== undefined &&
        filters.minStipend !== null &&
        filters.minStipend !== ""
    ) {
        const minS = Number(filters.minStipend);
        if (Number.isFinite(minS) && minS > 0) {
            if (
                item.stipend.minMonthly === null ||
                item.stipend.minMonthly < minS
            ) {
                return false;
            }
        }
    }

    if (
        filters.maxStipend !== undefined &&
        filters.maxStipend !== null &&
        filters.maxStipend !== ""
    ) {
        const maxS = Number(filters.maxStipend);
        if (Number.isFinite(maxS) && maxS >= 0) {
            if (
                item.stipend.minMonthly === null ||
                item.stipend.minMonthly > maxS
            ) {
                return false;
            }
        }
    }

    if (
        filters.minScore !== undefined &&
        filters.minScore !== null &&
        filters.minScore !== ""
    ) {
        const minScore = Number(filters.minScore);
        if (Number.isFinite(minScore) && minScore > 0) {
            if (item.overallScore === null || item.overallScore < minScore) {
                return false;
            }
        }
    }

    if (
        filters.minRequiredCoverage !== undefined &&
        filters.minRequiredCoverage !== null &&
        filters.minRequiredCoverage !== ""
    ) {
        const minReq = Number(filters.minRequiredCoverage);
        if (Number.isFinite(minReq) && minReq > 0) {
            if (
                item.requiredSkillCoverage === null ||
                item.requiredSkillCoverage < minReq
            ) {
                return false;
            }
        }
    }

    const completenessTier = String(filters.completenessTier || "").trim().toLowerCase();
    if (completenessTier && completenessTier !== "all") {
        if (item.evaluationTier !== completenessTier) return false;
    }

    return true;
}

/**
 * Evaluate, filter, deterministically rank, and sort internship opportunities.
 */
function rankOpportunities({
    applications = [],
    profileSkills = [],
    preferences = {},
    resumeAnalyses = [],
    filters = {},
    sortBy = "overall_score",
    referenceNow = new Date()
} = {}) {
    const { normalizedWeights, allZeroWeights } = normalizeWeights(
        preferences.weights || DEFAULT_WEIGHTS
    );

    const latestAnalysisByApp = new Map();
    for (const analysis of resumeAnalyses) {
        const appId = String(analysis?.application || "");
        if (!appId) continue;
        const existing = latestAnalysisByApp.get(appId);
        const currTime = new Date(analysis.createdAt || 0).getTime();
        const prevTime = existing ? new Date(existing.createdAt || 0).getTime() : -1;
        if (!existing || currTime >= prevTime) {
            latestAnalysisByApp.set(appId, analysis);
        }
    }

    const includeRejected = Boolean(preferences.includeRejected);
    const includeSelected =
        preferences.includeSelected === undefined
            ? true
            : Boolean(preferences.includeSelected);
    const excludeBelowMin = Boolean(
        preferences.excludeBelowMinStipend || filters.excludeBelowMinStipend
    );

    let excludedByStatusCount = 0;
    let excludedBelowMinStipendCount = 0;

    const evaluatedPool = [];

    for (const app of applications) {
        const status = app.status || "Applied";
        if (!includeRejected && status === "Rejected") {
            excludedByStatusCount += 1;
            continue;
        }
        if (!includeSelected && status === "Selected") {
            excludedByStatusCount += 1;
            continue;
        }

        const evaluated = evaluateSingleOpportunity(app, {
            profileSkills,
            preferences,
            latestResumeAnalysis:
                latestAnalysisByApp.get(String(app._id || "")) || null,
            referenceNow
        });

        if (excludeBelowMin && evaluated.stipend.belowMinimum) {
            excludedBelowMinStipendCount += 1;
            continue;
        }

        evaluatedPool.push(evaluated);
    }

    // Apply user filters
    const filteredPool = evaluatedPool.filter(item =>
        matchesRankingFilters(item, filters)
    );

    // Deterministic weighted rank calculation (separate from UI alternative sort orders)
    const weightedSorted = [...filteredPool].sort(compareByWeightedStrategy);

    let nextRank = 1;
    const withRanks = weightedSorted.map(item => {
        const weightedRank =
            item.evaluationTier === "insufficient_data" ? null : nextRank++;
        return {
            ...item,
            weightedRank
        };
    });

    // Apply selected display sort while retaining weightedRank badge on every card
    const effectiveSortBy = String(sortBy || "overall_score").trim();
    const displaySorted = [...withRanks].sort((a, b) =>
        compareByDisplaySort(a, b, effectiveSortBy)
    );

    const evaluatedItems = withRanks.filter(
        item => item.evaluationTier !== "insufficient_data"
    );
    const insufficientItems = withRanks.filter(
        item => item.evaluationTier === "insufficient_data"
    );

    const strongCompatibilityCount = evaluatedItems.filter(
        item => item.overallScore !== null && item.overallScore >= 75
    ).length;

    const incompleteInfoCount = withRanks.filter(
        item => item.dataCompleteness < 85
    ).length;

    const highestRanked = evaluatedItems.length > 0 ? evaluatedItems[0] : null;

    const filterOptions = {
        companies: [
            ...new Set(
                applications
                    .map(a => String(a.company || "").trim())
                    .filter(Boolean)
            )
        ].sort(),
        roles: [
            ...new Set(
                applications
                    .map(a => String(a.role || "").trim())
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
        locations: [
            ...new Set(
                evaluatedPool
                    .map(item => item.location)
                    .filter(loc => loc && loc !== "Not specified")
            )
        ].sort(),
        priorities: ["High", "Medium", "Low"]
    };

    return {
        summary: {
            totalApplications: applications.length,
            totalEvaluated: evaluatedItems.length,
            totalDisplayed: displaySorted.length,
            strongCompatibilityCount,
            incompleteInfoCount,
            insufficientDataCount: insufficientItems.length,
            excludedByStatusCount,
            excludedBelowMinStipendCount,
            highestRanked: highestRanked
                ? {
                      applicationId: highestRanked.applicationId,
                      company: highestRanked.company,
                      role: highestRanked.role,
                      overallScore: highestRanked.overallScore,
                      dataCompleteness: highestRanked.dataCompleteness
                  }
                : null,
            allZeroWeights,
            sortBy: effectiveSortBy,
            disclaimer: DISCLAIMER
        },
        normalizedWeights: Object.fromEntries(
            Object.entries(normalizedWeights).map(([k, v]) => [k, round2(v)])
        ),
        rankedOpportunities: displaySorted,
        evaluatedOpportunities: displaySorted.filter(
            item => item.evaluationTier !== "insufficient_data"
        ),
        insufficientDataOpportunities: displaySorted.filter(
            item => item.evaluationTier === "insufficient_data"
        ),
        filterOptions
    };
}

module.exports = {
    DISCLAIMER,
    FACTOR_ORDER,
    normalizeWeights,
    cleanRoleText,
    scoreStipendFactor,
    scoreRoleRelevanceFactor,
    scoreWorkModeFactor,
    scoreLocationFactor,
    calculateWeightedScore,
    evaluateSingleOpportunity,
    rankOpportunities
};
