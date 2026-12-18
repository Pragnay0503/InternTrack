const { classifyJobSkills } = require("./skillExtractorService");

const MONTH_MAP = {
    jan: 1,
    january: 1,
    feb: 2,
    february: 2,
    mar: 3,
    march: 3,
    apr: 4,
    april: 4,
    may: 5,
    jun: 6,
    june: 6,
    jul: 7,
    july: 7,
    aug: 8,
    august: 8,
    sep: 9,
    sept: 9,
    september: 9,
    oct: 10,
    october: 10,
    nov: 11,
    november: 11,
    dec: 12,
    december: 12
};

const STOP_COMPANY_CANDIDATES = new Set([
    "we",
    "our",
    "our team",
    "the company",
    "company",
    "you",
    "candidates",
    "applicants",
    "interns",
    "this role"
]);

function cleanValue(value, maxLength = 120) {
    return String(value || "")
        .replace(/\s+/g, " ")
        .replace(/^[\s:–\-|]+|[\s,;|]+$/g, "")
        .trim()
        .slice(0, maxLength);
}

function formatIsoDate(year, month, day) {
    const y = Number(year);
    const m = Number(month);
    const d = Number(day);
    const check = new Date(Date.UTC(y, m - 1, d));

    if (
        check.getUTCFullYear() !== y ||
        check.getUTCMonth() !== m - 1 ||
        check.getUTCDate() !== d
    ) {
        return null;
    }

    return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function extractCompany(text) {
    const labelMatch =
        /^\s*(?:company(?:\s+name)?|organization|employer)\s*[:\-–]\s*(.+)$/im.exec(
            text
        );
    if (labelMatch) {
        const candidate = cleanValue(labelMatch[1], 100);
        if (candidate && !STOP_COMPANY_CANDIDATES.has(candidate.toLowerCase())) {
            return candidate;
        }
    }

    const aboutMatch =
        /^\s*about\s+(?!(?:the\s+(?:role|job|position|internship|opportunity|team)|us)\b)([A-Z][A-Za-z0-9&.'() -]{1,60})\s*:?$/m.exec(
            text
        );
    if (aboutMatch) {
        const candidate = cleanValue(aboutMatch[1], 100);
        if (candidate && !STOP_COMPANY_CANDIDATES.has(candidate.toLowerCase())) {
            return candidate;
        }
    }

    const hiringMatch =
        /\b([A-Z][A-Za-z0-9&.'-]{1,40}(?:\s+[A-Z][A-Za-z0-9&.'-]{1,30}){0,3})\s+(?:is|are)\s+(?:hiring|looking\s+for|seeking|recruiting)\b/.exec(
            text
        );
    if (hiringMatch) {
        const candidate = cleanValue(hiringMatch[1], 100);
        if (candidate && !STOP_COMPANY_CANDIDATES.has(candidate.toLowerCase())) {
            return candidate;
        }
    }

    const joinMatch =
        /\b(?:join|at)\s+([A-Z][A-Za-z0-9&.'-]{1,40}(?:\s+[A-Z][A-Za-z0-9&.'-]{1,30}){0,2})(?:,|\s+(?:as|to|we)\b)/.exec(
            text
        );
    if (joinMatch) {
        const candidate = cleanValue(joinMatch[1], 100);
        if (candidate && !STOP_COMPANY_CANDIDATES.has(candidate.toLowerCase())) {
            return candidate;
        }
    }

    return null;
}

function extractRole(text) {
    const labelMatch =
        /^\s*(?:role|job\s*title|position|internship\s*title|title)\s*[:\-–]\s*(.+)$/im.exec(
            text
        );
    if (labelMatch) {
        const cleaned = cleanValue(
            labelMatch[1].replace(/\s*\((?:remote|hybrid|on-?site|summer|winter|20\d\d)[^)]*\)\s*$/i, ""),
            100
        );
        if (cleaned) return cleaned;
    }

    const seekingMatch =
        /\b(?:hiring|looking\s+for|seeking)\s+(?:a|an)\s+([A-Za-z0-9/&+(). -]{3,80}?\b(?:intern(?:ship)?|trainee|apprentice))\b/i.exec(
            text
        );
    if (seekingMatch) {
        const cleaned = cleanValue(seekingMatch[1], 100);
        if (cleaned) return cleaned;
    }

    const lines = text
        .replace(/\r\n/g, "\n")
        .split("\n")
        .map(line => line.trim())
        .filter(Boolean);

    for (const line of lines.slice(0, 4)) {
        if (
            line.length <= 90 &&
            /\b(?:intern|internship|trainee)\b/i.test(line) &&
            !/^(?:about|company|location|stipend|duration|apply)\b/i.test(line)
        ) {
            const stripped = line
                .split(/\s+[|\-–—]\s+/)[0]
                .replace(/\s*\([^)]*\)\s*$/, "");
            const cleaned = cleanValue(stripped, 100);
            if (cleaned) return cleaned;
        }
    }

    return null;
}

function extractEducationalQualifications(text) {
    const degreeRules = [
        { label: "B.Tech", pattern: /\bb\.?\s*tech\b/i },
        { label: "B.E.", pattern: /\bb\.?\s*e\.?(?=\b|\s|\/|,)/i },
        { label: "M.Tech", pattern: /\bm\.?\s*tech\b/i },
        { label: "M.E.", pattern: /\bm\.?\s*e\.?(?=\b|\s|\/|,)/i },
        { label: "BCA", pattern: /\bbca\b/i },
        { label: "MCA", pattern: /\bmca\b/i },
        { label: "B.Sc", pattern: /\bb\.?\s*sc\b/i },
        { label: "M.Sc", pattern: /\bm\.?\s*sc\b/i },
        { label: "B.S.", pattern: /\bb\.?\s*s\.?\b(?=\s+(?:in|degree|or)\b)/i },
        { label: "M.S.", pattern: /\bm\.?\s*s\.?\b(?=\s+(?:in|degree|or)\b)/i },
        { label: "Bachelor's Degree", pattern: /\bbachelor(?:'s|s)?(?:\s+degree)?\b/i },
        { label: "Master's Degree", pattern: /\bmaster(?:'s|s)?(?:\s+degree)?\b/i },
        { label: "MBA", pattern: /\bmba\b/i },
        { label: "Ph.D.", pattern: /\bph\.?\s*d\.?\b/i },
        { label: "Diploma", pattern: /\bdiploma\b/i }
    ];

    const fieldRules = [
        { label: "Computer Science", pattern: /\bcomputer\s+science(?:\s+(?:&|and)\s+engineering)?\b|\bcse\b/i },
        { label: "Information Technology", pattern: /\binformation\s+technology\b/i },
        { label: "Electronics & Communication", pattern: /\belectronics(?:\s+(?:&|and)\s+communication)?\b|\bece\b/i },
        { label: "Data Science", pattern: /\bdata\s+science\b/i },
        { label: "Mathematics / Statistics", pattern: /\b(?:mathematics|statistics)\b/i }
    ];

    const found = new Set();

    for (const rule of degreeRules) {
        if (rule.pattern.test(text)) {
            found.add(rule.label);
        }
    }

    const educationLines = text
        .replace(/\r\n/g, "\n")
        .split("\n")
        .filter(line =>
            /\b(?:pursuing|degree|graduate|graduation|students?|qualifications?|eligibility|b\.?\s*tech|b\.?\s*e\.?|m\.?\s*tech|m\.?\s*e\.?|b\.?\s*sc|m\.?\s*sc|bca|mca|bachelor|master|mba|ph\.?\s*d|diploma)\b/i.test(
                line
            )
        )
        .join("\n");

    if (educationLines) {
        for (const rule of fieldRules) {
            if (rule.pattern.test(educationLines)) {
                found.add(rule.label);
            }
        }
    }

    return [...found];
}

function extractEligibleAcademicYears(text) {
    const rules = [
        { label: "Pre-final year", pattern: /\bpre[- ]?final\s+year\b/i },
        { label: "Final year", pattern: /\b(?<!pre[- ])final\s+year\b/i },
        { label: "1st year", pattern: /\b(?:1st|first)[- ]year\b/i },
        { label: "2nd year", pattern: /\b(?:2nd|second)[- ]year\b/i },
        { label: "3rd year", pattern: /\b(?:3rd|third)[- ]year\b/i },
        { label: "4th year", pattern: /\b(?:4th|fourth)[- ]year\b/i },
        { label: "Undergraduate students", pattern: /\bundergraduates?\b|\bpursuing\s+(?:a\s+)?bachelor/i },
        { label: "Postgraduate students", pattern: /\bpostgraduates?\b|\bpursuing\s+(?:a\s+)?master/i }
    ];

    const found = new Set();
    for (const rule of rules) {
        if (rule.pattern.test(text)) {
            found.add(rule.label);
        }
    }

    const batchRegex =
        /\b(?:(?:202[4-9]|203\d)\s*(?:batch|pass[- ]?out|graduates?)|(?:class\s+of|graduating(?:\s+in)?)\s+(202[4-9]|203\d))\b/gi;
    for (const match of text.matchAll(batchRegex)) {
        const yearMatch = /20\d{2}/.exec(match[0]);
        if (yearMatch) {
            found.add(`${yearMatch[0]} batch`);
        }
    }

    return [...found];
}

function extractMinimumCgpaOrPercentage(text) {
    const cgpaPatterns = [
        /(?:min(?:imum)?|at\s+least|>=?|above)?\s*(\d(?:\.\d{1,2})?)\s*(?:\/\s*(10|4(?:\.0)?))?\s*(?:\+|or\s+above\s*)?\b(cgpa|gpa)\b/i,
        /\b(cgpa|gpa)\s*(?:of|:|>=?|>|at\s+least|minimum)?\s*(\d(?:\.\d{1,2})?)(?:\s*\/\s*(10|4(?:\.0)?))?/i
    ];

    for (const pattern of cgpaPatterns) {
        const match = pattern.exec(text);
        if (match) {
            const isLabelFirst = /^(?:cgpa|gpa)$/i.test(match[1]);
            const value = Number(isLabelFirst ? match[2] : match[1]);
            const scale = match[3] || (!isLabelFirst ? match[2] : null);
            const numericScale = scale ? Number(scale) : null;

            if (
                !Number.isNaN(value) &&
                value > 0 &&
                value <= (numericScale || 10)
            ) {
                return cleanValue(
                    `${value}${numericScale ? `/${numericScale}` : ""} ${(isLabelFirst ? match[1] : match[3] || "CGPA").toUpperCase()}`,
                    120
                );
            }
        }
    }

    // Require academic context so "100% remote" never matches academic percentage
    const percentageRegex =
        /(?:(?:min(?:imum)?|at\s+least|>=?|aggregate|marks|percentage|academic|score|10th|12th|graduation)[^.\n]{0,30}?(\d{2}(?:\.\d{1,2})?)\s*%|(\d{2}(?:\.\d{1,2})?)\s*%\s*(?:or\s+above\s*)?(?:marks|aggregate|percentage|in\s+(?:10th|12th|graduation|academics)))/i;
    const pctMatch = percentageRegex.exec(text);
    if (pctMatch) {
        const pct = Number(pctMatch[1] || pctMatch[2]);
        if (!Number.isNaN(pct) && pct >= 35 && pct <= 100) {
            return `${pct}%`;
        }
    }

    return null;
}

function parseMoneyAmount(numStr, kSuffix) {
    const base = Number(String(numStr).replace(/,/g, ""));
    if (Number.isNaN(base) || base < 0) return null;
    const multiplier = kSuffix && /^k$/i.test(kSuffix) ? 1000 : 1;
    return Math.round(base * multiplier);
}

function detectCurrency(snippet) {
    if (/₹|rs\.?|inr/i.test(snippet)) return "₹";
    if (/\$|usd/i.test(snippet)) return "$";
    if (/€|eur/i.test(snippet)) return "€";
    return "₹";
}

function extractStipend(text) {
    const monthlyPattern =
        /(?:₹|rs\.?|inr|\$|usd|€|eur)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?(?:\s*(?:-|–|to)\s*(?:₹|rs\.?|inr|\$|usd|€|eur)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?)?(?:\s*(?:inr|rs\.?|usd|eur))?\s*(?:\/\s*|\s*per\s*|\s+a\s+|\s+)(?:month|mo|monthly)\b/gi;

    const monthlyLabeledPattern =
        /monthly\s+stipend\s*[:\-–]\s*(?:₹|rs\.?|inr|\$|usd|€|eur)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?(?:\s*(?:-|–|to)\s*(?:₹|rs\.?|inr|\$|usd|€|eur)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?)?/i;

    const annualPattern =
        /(?:(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*lpa\b|(?:₹|rs\.?|inr|\$|usd|€|eur)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?(?:\s*(?:-|–|to)\s*(?:₹|rs\.?|inr|\$|usd|€|eur)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?)?\s*(?:\/\s*|\s*per\s*|\s+)(?:annum|year|yr|annually)\b|(?:annual\s+(?:salary|ctc|package|compensation)|ctc)\s*[:\-–]\s*(?:₹|rs\.?|inr|\$|usd)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(?:lpa|k|lakhs?)?)/i;

    const monthlyMatch =
        monthlyPattern.exec(text) || monthlyLabeledPattern.exec(text);
    const annualMatch = annualPattern.exec(text);

    if (monthlyMatch) {
        const minVal = parseMoneyAmount(monthlyMatch[1], monthlyMatch[2]);
        const maxVal = monthlyMatch[3]
            ? parseMoneyAmount(monthlyMatch[3], monthlyMatch[4])
            : minVal;

        if (minVal !== null && maxVal !== null) {
            const minMonthly = Math.min(minVal, maxVal);
            const maxMonthly = Math.max(minVal, maxVal);
            const currency = detectCurrency(monthlyMatch[0]);
            const formattedText =
                minMonthly === maxMonthly
                    ? `${currency}${minMonthly.toLocaleString("en-IN")} / month`
                    : `${currency}${minMonthly.toLocaleString("en-IN")} - ${currency}${maxMonthly.toLocaleString("en-IN")} / month`;

            return {
                type: "monthly",
                minMonthly,
                maxMonthly,
                currency,
                raw: cleanValue(monthlyMatch[0], 150),
                formattedText,
                note: annualMatch
                    ? `Also mentions annual compensation (${cleanValue(annualMatch[0], 60)}); using the monthly internship stipend.`
                    : null
            };
        }
    }

    if (annualMatch) {
        return {
            type: "annual_excluded",
            minMonthly: null,
            maxMonthly: null,
            currency: detectCurrency(annualMatch[0]),
            raw: cleanValue(annualMatch[0], 150),
            formattedText: cleanValue(annualMatch[0], 150),
            note: "Annual compensation / CTC detected rather than a monthly internship stipend. Verify monthly stipend manually before saving."
        };
    }

    if (/\bunpaid(?:\s+internship)?\b/i.test(text)) {
        return {
            type: "unpaid",
            minMonthly: 0,
            maxMonthly: 0,
            currency: null,
            raw: "Unpaid",
            formattedText: "Unpaid (₹0 / month)",
            note: null
        };
    }

    const ambiguousNumeric =
        /^\s*(?:stipend|compensation)\s*[:\-–]\s*(?:₹|rs\.?|inr|\$|usd)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?(?:\s*(?:-|–|to)\s*(?:₹|rs\.?|inr|\$|usd)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?)?\s*$/im.exec(
            text
        );
    if (ambiguousNumeric) {
        return {
            type: "ambiguous",
            minMonthly: null,
            maxMonthly: null,
            currency: detectCurrency(ambiguousNumeric[0]),
            raw: cleanValue(ambiguousNumeric[0], 150),
            formattedText: cleanValue(ambiguousNumeric[0], 150),
            note: "Stipend figure found without a time period (monthly vs. lump-sum/annual). Confirm monthly value manually."
        };
    }

    const qualitativeStipend =
        /\b(?:competitive\s+stipend|performance[- ]based\s+stipend|stipend\s*[:\-–]\s*(?:negotiable|competitive|performance[- ]based|as\s+per\s+industry\s+standards?))\b/i.exec(
            text
        );
    if (qualitativeStipend) {
        return {
            type: "ambiguous",
            minMonthly: null,
            maxMonthly: null,
            currency: null,
            raw: cleanValue(qualitativeStipend[0], 150),
            formattedText: cleanValue(qualitativeStipend[0], 150),
            note: "Stipend is described qualitatively rather than as a numeric monthly amount."
        };
    }

    return {
        type: "missing",
        minMonthly: null,
        maxMonthly: null,
        currency: null,
        raw: null,
        formattedText: "",
        note: null
    };
}

function stripTrailingSentencePeriod(value) {
    return String(value || "").replace(/\.\s*$/, "").trim();
}

function extractDuration(text) {
    const labeled =
        /^\s*(?:internship\s+)?duration\s*[:\-–]\s*(.+)$/im.exec(text);
    if (labeled) {
        const cleaned = stripTrailingSentencePeriod(cleanValue(labeled[1], 120));
        if (cleaned) return cleaned;
    }

    const durationRegex =
        /\b(\d+(?:\s*(?:-|–|to)\s*\d+)?\s*(?:weeks?|months?))(?!\s*(?:of\s+)?experience\b)/i;
    const match = durationRegex.exec(text);
    return match ? stripTrailingSentencePeriod(cleanValue(match[1], 120)) : null;
}

function extractWorkMode(text) {
    const hasRemote = /\b(?:remote|work\s+from\s+home|wfh)\b/i.test(text);
    const hasHybrid = /\bhybrid\b/i.test(text);
    const hasOnsite =
        /\b(?:on[- ]?site|in[- ]office|work\s+from\s+office|wfo)\b/i.test(text);

    if (hasHybrid) return "Hybrid";
    if (hasRemote && hasOnsite) return "Not specified";
    if (hasRemote) return "Remote";
    if (hasOnsite) return "On-site";
    return "Not specified";
}

function extractLocation(text) {
    const labelMatch =
        /^\s*(?:work\s*)?(?:locations?|city)\s*[:\-–]\s*(.+)$/im.exec(text);
    if (labelMatch) {
        const cleaned = stripTrailingSentencePeriod(
            cleanValue(labelMatch[1], 150)
        );
        if (cleaned) return cleaned;
    }

    const proseMatch =
        /\b(?:based\s+in|located\s+in|office\s+in)\s+([A-Z][A-Za-z .,-]{2,50}?)(?=[.;\n]|$)/.exec(
            text
        );
    if (proseMatch) {
        const cleaned = stripTrailingSentencePeriod(
            cleanValue(proseMatch[1], 150)
        );
        if (cleaned) return cleaned;
    }

    return null;
}

function parseDateCandidate(snippet) {
    // 1. ISO YYYY-MM-DD
    const isoMatch = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(snippet);
    if (isoMatch) {
        const isoDate = formatIsoDate(isoMatch[1], isoMatch[2], isoMatch[3]);
        if (isoDate) {
            return {
                raw: isoMatch[0],
                isoDate,
                status: "parsed",
                note: null
            };
        }
    }

    // 2. Named month with day and year: "31 Dec 2026" or "31st December, 2026"
    const dmyNamed =
        /\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+),?\s+(20\d{2})\b/.exec(
            snippet
        );
    if (dmyNamed) {
        const month = MONTH_MAP[dmyNamed[2].toLowerCase()];
        if (month) {
            const isoDate = formatIsoDate(dmyNamed[3], month, dmyNamed[1]);
            if (isoDate) {
                return {
                    raw: dmyNamed[0],
                    isoDate,
                    status: "parsed",
                    note: null
                };
            }
        }
    }

    // 3. Named month first: "December 31, 2026"
    const mdyNamed =
        /\b([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})\b/.exec(
            snippet
        );
    if (mdyNamed) {
        const month = MONTH_MAP[mdyNamed[1].toLowerCase()];
        if (month) {
            const isoDate = formatIsoDate(mdyNamed[3], month, mdyNamed[2]);
            if (isoDate) {
                return {
                    raw: mdyNamed[0],
                    isoDate,
                    status: "parsed",
                    note: null
                };
            }
        }
    }

    // 4. Numeric slash or dash date with 4-digit year: NN/NN/YYYY or NN-NN-YYYY
    const numericMatch = /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/.exec(
        snippet
    );
    if (numericMatch) {
        const first = Number(numericMatch[1]);
        const second = Number(numericMatch[2]);
        const year = Number(numericMatch[3]);

        if (first > 12 && second <= 12) {
            const isoDate = formatIsoDate(year, second, first);
            if (isoDate) {
                return {
                    raw: numericMatch[0],
                    isoDate,
                    status: "parsed",
                    note: null
                };
            }
        } else if (second > 12 && first <= 12) {
            const isoDate = formatIsoDate(year, first, second);
            if (isoDate) {
                return {
                    raw: numericMatch[0],
                    isoDate,
                    status: "parsed",
                    note: null
                };
            }
        } else if (first <= 12 && second <= 12 && first === second) {
            const isoDate = formatIsoDate(year, first, second);
            if (isoDate) {
                return {
                    raw: numericMatch[0],
                    isoDate,
                    status: "parsed",
                    note: null
                };
            }
        } else if (first <= 12 && second <= 12) {
            return {
                raw: numericMatch[0],
                isoDate: null,
                status: "ambiguous",
                note: `Numeric date "${numericMatch[0]}" is ambiguous (could be DD/MM/YYYY or MM/DD/YYYY). Please enter the confirmed date.`
            };
        }
    }

    // 5. Named month + day without year
    const partialNamed =
        /\b(?:([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?|(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+))\b/.exec(
            snippet
        );
    if (partialNamed) {
        const monthWord = (partialNamed[1] || partialNamed[4] || "").toLowerCase();
        if (MONTH_MAP[monthWord]) {
            return {
                raw: partialNamed[0],
                isoDate: null,
                status: "ambiguous",
                note: `Deadline "${partialNamed[0]}" has no year specified. Please verify and enter the full date.`
            };
        }
    }

    return null;
}

function extractDeadline(text) {
    const deadlineLineRegex =
        /(?:application\s+deadline|deadline|apply\s+(?:by|before)|last\s+date(?:\s+to\s+apply)?|closing\s+date|closes\s+on|applications\s+close|due\s+by|submit\s+by)\s*[:\-–]?\s*([^\n]+)/gi;

    for (const match of text.matchAll(deadlineLineRegex)) {
        const snippet = match[1].trim();
        const parsed = parseDateCandidate(snippet);
        if (parsed) {
            return parsed;
        }

        if (/\b(?:rolling|asap|immediate|immediately|open\s+until\s+filled)\b/i.test(snippet)) {
            return {
                raw: cleanValue(snippet, 80),
                isoDate: null,
                status: "ambiguous",
                note: "Rolling or immediate deadline — no fixed calendar date specified."
            };
        }
    }

    return {
        raw: null,
        isoDate: null,
        status: "missing",
        note: null
    };
}

function extractSectionBullets(text, headingRegex, stopHeadingRegex, maxItems = 12) {
    const lines = text.replace(/\r\n/g, "\n").split("\n");
    const collected = [];
    let active = false;

    for (const rawLine of lines) {
        const trimmed = rawLine.trim();
        if (!trimmed) continue;

        const headingCandidate = trimmed
            .replace(/^[\s#*\-•]+/, "")
            .replace(/[:\-–\s]+$/, "")
            .trim();

        const isHeadingLine =
            headingCandidate.length > 0 &&
            headingCandidate.length <= 60 &&
            (trimmed.endsWith(":") || !/[.,;!?]/.test(headingCandidate));

        if (isHeadingLine && headingRegex.test(headingCandidate)) {
            active = true;
            const inlineRemainder = trimmed.split(/[:\-–]\s+/).slice(1).join(": ").trim();
            if (inlineRemainder) {
                collected.push(inlineRemainder);
            }
            continue;
        }

        if (active && isHeadingLine && stopHeadingRegex.test(headingCandidate)) {
            break;
        }

        if (active) {
            const item = trimmed
                .replace(/^[-*•●▪◦]\s*/, "")
                .replace(/^\d+[.)]\s*/, "")
                .trim();

            if (item.length >= 4) {
                collected.push(item.slice(0, 300));
            }
        }
    }

    return [...new Set(collected)].slice(0, maxItems);
}

function extractSelectionProcess(text) {
    const sectionItems = extractSectionBullets(
        text,
        /^(?:selection\s+process|hiring\s+process|interview\s+process|recruitment\s+process|rounds?)$/i,
        /^(?:responsibilities|requirements?|preferred|qualifications?|eligibility|stipend|compensation|location|duration|about|benefits|how\s+to\s+apply)/i,
        8
    );

    if (
        sectionItems.length === 1 &&
        /(?:->|→|>|,|\bfollowed\s+by\b|\bthen\b)/i.test(sectionItems[0])
    ) {
        return sectionItems[0]
            .split(/\s*(?:->|→|>|,|\bfollowed\s+by\b|\bthen\b)\s*/i)
            .map(step =>
                stripTrailingSentencePeriod(
                    cleanValue(step.replace(/^(?:a|an)\s+/i, ""), 100)
                )
            )
            .map(step =>
                step ? step.charAt(0).toUpperCase() + step.slice(1) : ""
            )
            .filter(Boolean);
    }

    if (sectionItems.length > 0) {
        return sectionItems;
    }

    const stageRules = [
        { label: "Resume Shortlisting", pattern: /\bresume\s+shortlisting\b|\bshortlisting\b/i },
        { label: "Online Assessment / Coding Test", pattern: /\b(?:online\s+assessment|coding\s+(?:test|round|challenge)|aptitude\s+test)\b/i },
        { label: "Take-home Assignment", pattern: /\b(?:take[- ]home\s+assignment|technical\s+assignment|case\s+study)\b/i },
        { label: "Technical Interview", pattern: /\btechnical\s+interview(?:s|ing)?\b/i },
        { label: "HR Interview", pattern: /\bhr\s+(?:interview|round|discussion)\b/i }
    ];

    const detected = [];
    for (const stage of stageRules) {
        if (stage.pattern.test(text)) {
            detected.push(stage.label);
        }
    }

    return detected;
}

function extractResponsibilities(text) {
    return extractSectionBullets(
        text,
        /^(?:responsibilities|key\s+responsibilities|role\s*(?:&|and)\s*responsibilities|what\s+you(?:'ll|\s+will)\s+do|day[- ]to[- ]day|key\s+duties)$/i,
        /^(?:requirements?|required|preferred|nice[- ]to[- ]have|good[- ]to[- ]have|must[- ]have|skills?|who\s+you\s+are|what\s+we(?:'re|\s+are)\s+looking\s+for|qualifications?|eligibility|stipend|compensation|salary|location|duration|selection\s+process|hiring\s+process|interview\s+process|benefits|perks|about|how\s+to\s+apply)/i,
        12
    );
}

function extractApplicationLink(text) {
    const matches = text.match(/https?:\/\/[^\s<>"')]+/gi) || [];

    for (const raw of matches) {
        const candidate = raw.replace(/[.,;!?)\]]+$/, "");
        try {
            const url = new URL(candidate);
            if (url.protocol === "http:" || url.protocol === "https:") {
                return url.toString().slice(0, 2048);
            }
        } catch {
            // try next URL
        }
    }

    return null;
}

function inferPlatform(text, applicationLink) {
    const haystack = `${applicationLink || ""}\n${text}`;
    if (/linkedin\.com/i.test(haystack)) return "LinkedIn";
    if (/unstop\.com/i.test(haystack)) return "Unstop";
    if (/internshala\.com/i.test(haystack)) return "Internshala";
    if (applicationLink) return "Company Website";
    return "Other";
}

/**
 * Analyze an internship job description locally using rule-based NLP and the
 * shared skill dictionary. Never invents fields absent from the text.
 */
function analyzeJobDescription(jobDescriptionText) {
    const text = String(jobDescriptionText || "").trim();

    const company = extractCompany(text);
    const role = extractRole(text);
    const skillClassification = classifyJobSkills(text);
    const educationalQualifications = extractEducationalQualifications(text);
    const eligibleAcademicYears = extractEligibleAcademicYears(text);
    const minimumCgpaOrPercentage = extractMinimumCgpaOrPercentage(text);
    const stipend = extractStipend(text);
    const duration = extractDuration(text);
    const workMode = extractWorkMode(text);
    const location = extractLocation(text);
    const deadline = extractDeadline(text);
    const selectionProcess = extractSelectionProcess(text);
    const responsibilities = extractResponsibilities(text);
    const applicationLink = extractApplicationLink(text);
    const suggestedPlatform = inferPlatform(text, applicationLink);

    const missingFields = [];
    if (!company) missingFields.push("Company name");
    if (!role) missingFields.push("Internship role");
    if (skillClassification.requiredTechnicalSkills.length === 0) {
        missingFields.push("Required technical skills");
    }
    if (skillClassification.preferredTechnicalSkills.length === 0) {
        missingFields.push("Preferred technical skills");
    }
    if (skillClassification.softSkills.length === 0) {
        missingFields.push("Soft skills");
    }
    if (educationalQualifications.length === 0) {
        missingFields.push("Educational qualifications");
    }
    if (eligibleAcademicYears.length === 0) {
        missingFields.push("Eligible academic years");
    }
    if (!minimumCgpaOrPercentage) {
        missingFields.push("Minimum CGPA or percentage");
    }
    if (stipend.type === "missing") {
        missingFields.push("Monthly stipend");
    }
    if (!duration) missingFields.push("Internship duration");
    if (workMode === "Not specified") missingFields.push("Work mode");
    if (!location) missingFields.push("Location");
    if (deadline.status === "missing") missingFields.push("Application deadline");
    if (selectionProcess.length === 0) missingFields.push("Selection process");
    if (responsibilities.length === 0) missingFields.push("Responsibilities");
    if (!applicationLink) missingFields.push("Application link");

    const ambiguities = [];
    if (stipend.note) ambiguities.push(stipend.note);
    if (deadline.note) ambiguities.push(deadline.note);

    return {
        company,
        role,
        requiredTechnicalSkills: skillClassification.requiredTechnicalSkills,
        preferredTechnicalSkills: skillClassification.preferredTechnicalSkills,
        inferredSkills: skillClassification.inferredSkills,
        softSkills: skillClassification.softSkills,
        hasExplicitSkillClassification:
            skillClassification.hasExplicitClassification,
        educationalQualifications,
        eligibleAcademicYears,
        minimumCgpaOrPercentage,
        stipend,
        duration,
        workMode,
        location,
        deadline,
        selectionProcess,
        responsibilities,
        applicationLink,
        suggestedPlatform,
        missingFields,
        ambiguities
    };
}

module.exports = {
    analyzeJobDescription,
    extractStipend,
    extractWorkMode,
    extractLocation
};
