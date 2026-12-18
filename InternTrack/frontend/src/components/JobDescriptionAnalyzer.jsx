import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
    APPLICATIONS_API,
    JOB_DESCRIPTIONS_API,
    apiRequest
} from "../api/client";
import { getToday } from "../utils/dateUtils";
import EditableTagList from "./EditableTagList";

const workModes = ["Remote", "Hybrid", "On-site", "Not specified"];
const platforms = [
    "LinkedIn",
    "Unstop",
    "Internshala",
    "Company Website",
    "Referral",
    "Other"
];

function createFormStateFromExtracted(extracted) {
    const stipendValue =
        extracted.stipend?.type === "monthly" ||
        extracted.stipend?.type === "unpaid"
            ? String(extracted.stipend.minMonthly ?? "")
            : "";

    return {
        company: extracted.company || "",
        role: extracted.role || "",
        workMode: extracted.workMode || "Not specified",
        location: extracted.location || "",
        duration: extracted.duration || "",
        applicationLink: extracted.applicationLink || "",
        platform: extracted.suggestedPlatform || "Other",
        stipend: stipendValue,
        stipendText: extracted.stipend?.formattedText || "",
        stipendMin: extracted.stipend?.minMonthly ?? null,
        stipendMax: extracted.stipend?.maxMonthly ?? null,
        stipendType: extracted.stipend?.type || "missing",
        stipendNote: extracted.stipend?.note || "",
        deadline: extracted.deadline?.isoDate || "",
        deadlineRaw: extracted.deadline?.raw || "",
        deadlineStatus: extracted.deadline?.status || "missing",
        deadlineNote: extracted.deadline?.note || "",
        minimumCgpaOrPercentage: extracted.minimumCgpaOrPercentage || "",
        educationalQualifications: extracted.educationalQualifications || [],
        eligibleAcademicYears: extracted.eligibleAcademicYears || [],
        requiredTechnicalSkills: extracted.requiredTechnicalSkills || [],
        preferredTechnicalSkills: extracted.preferredTechnicalSkills || [],
        inferredSkills: extracted.inferredSkills || [],
        softSkills: extracted.softSkills || [],
        selectionProcess: extracted.selectionProcess || [],
        responsibilitiesText: (extracted.responsibilities || []).join("\n"),
        missingFields: extracted.missingFields || [],
        ambiguities: extracted.ambiguities || []
    };
}

function createFormStateFromApplication(application) {
    const details = application.structuredJobDetails || {};
    return {
        company: application.company || "",
        role: application.role || "",
        workMode: application.workMode || "Not specified",
        location: details.location || "",
        duration: details.duration || "",
        applicationLink: application.applicationLink || "",
        platform: application.platform || "Other",
        stipend:
            application.stipend !== undefined && application.stipend !== null
                ? String(application.stipend)
                : "",
        stipendText: details.stipendText || "",
        stipendMin: details.stipendMin ?? null,
        stipendMax: details.stipendMax ?? null,
        stipendType: details.stipendText ? "monthly" : "missing",
        stipendNote: "",
        deadline: application.deadline
            ? String(application.deadline).slice(0, 10)
            : "",
        deadlineRaw: "",
        deadlineStatus: application.deadline ? "parsed" : "missing",
        deadlineNote: "",
        minimumCgpaOrPercentage: details.minimumCgpaOrPercentage || "",
        educationalQualifications: details.educationalQualifications || [],
        eligibleAcademicYears: details.eligibleAcademicYears || [],
        requiredTechnicalSkills: details.requiredTechnicalSkills || [],
        preferredTechnicalSkills: details.preferredTechnicalSkills || [],
        inferredSkills: details.inferredSkills || [],
        softSkills: details.softSkills || [],
        selectionProcess: details.selectionProcess || [],
        responsibilitiesText: (details.responsibilities || []).join("\n"),
        missingFields: [],
        ambiguities: []
    };
}

function buildStructuredDetailsPayload(fields) {
    const responsibilities = fields.responsibilitiesText
        .split("\n")
        .map(line => line.trim())
        .filter(Boolean);

    const parsedStipend =
        fields.stipend !== "" && !Number.isNaN(Number(fields.stipend))
            ? Number(fields.stipend)
            : null;

    return {
        requiredTechnicalSkills: fields.requiredTechnicalSkills,
        preferredTechnicalSkills: fields.preferredTechnicalSkills,
        inferredSkills: fields.inferredSkills,
        softSkills: fields.softSkills,
        educationalQualifications: fields.educationalQualifications,
        eligibleAcademicYears: fields.eligibleAcademicYears,
        minimumCgpaOrPercentage: fields.minimumCgpaOrPercentage.trim(),
        stipendText:
            fields.stipendText.trim() ||
            (parsedStipend !== null ? `₹${parsedStipend.toLocaleString("en-IN")} / month` : ""),
        stipendMin: fields.stipendMin ?? parsedStipend,
        stipendMax: fields.stipendMax ?? parsedStipend,
        duration: fields.duration.trim(),
        location: fields.location.trim(),
        selectionProcess: fields.selectionProcess,
        responsibilities,
        analyzedAt: new Date().toISOString()
    };
}

function JobDescriptionAnalyzer({
    applications,
    onApplicationCreated,
    onApplicationUpdated
}) {
    const location = useLocation();
    const navigate = useNavigate();

    const prefillApp = location.state?.applicationId
        ? applications.find(a => a._id === location.state.applicationId)
        : null;

    const [jobDescription, setJobDescription] = useState(
        () => prefillApp?.jobDescription || ""
    );
    const [fields, setFields] = useState(() =>
        prefillApp?.structuredJobDetails
            ? createFormStateFromApplication(prefillApp)
            : null
    );
    const [selectedApplicationId, setSelectedApplicationId] = useState(
        () => prefillApp?._id || ""
    );
    const [mergeCoreFields, setMergeCoreFields] = useState(true);

    const [analyzing, setAnalyzing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [statusMessage, setStatusMessage] = useState("");

    async function handleAnalyze(event) {
        event.preventDefault();
        setError("");
        setStatusMessage("");

        if (!jobDescription.trim()) {
            setError("Please paste a job description before analyzing.");
            return;
        }

        setAnalyzing(true);
        try {
            const data = await apiRequest(`${JOB_DESCRIPTIONS_API}/analyze`, {
                method: "POST",
                body: JSON.stringify({ jobDescription })
            });

            setJobDescription(data.jobDescription);
            setFields(createFormStateFromExtracted(data.extracted));
        } catch (err) {
            setError(err.message);
        } finally {
            setAnalyzing(false);
        }
    }

    function updateField(name, value) {
        setFields(prev => ({
            ...prev,
            [name]: value
        }));
    }

    function parseMonthlyStipendForApplication() {
        if (fields.stipend === "" || fields.stipend === null) {
            return 0;
        }

        const num = Number(fields.stipend);
        if (!Number.isInteger(num) || num < 0) {
            throw new Error(
                "Monthly stipend must be a whole number (0 or higher)."
            );
        }
        return num;
    }

    async function handleCreateApplication() {
        if (!fields) return;
        setError("");
        setStatusMessage("");

        const company = fields.company.trim();
        const role = fields.role.trim();

        if (!company || !role) {
            setError(
                "Company name and internship role are required to create an application. Fill in any missing fields first."
            );
            return;
        }

        let stipendNum;
        try {
            stipendNum = parseMonthlyStipendForApplication();
        } catch (err) {
            setError(err.message);
            return;
        }

        setSaving(true);
        try {
            const payload = {
                company,
                role,
                stipend: stipendNum,
                status: "Applied",
                platform: fields.platform || "Other",
                workMode: fields.workMode || "Not specified",
                appliedDate: getToday(),
                deadline: fields.deadline || null,
                applicationLink: fields.applicationLink.trim(),
                jobDescription: jobDescription.trim(),
                structuredJobDetails: buildStructuredDetailsPayload(fields)
            };

            const created = await apiRequest(APPLICATIONS_API, {
                method: "POST",
                body: JSON.stringify(payload)
            });

            onApplicationCreated(created);
            setSelectedApplicationId(created._id);
            setStatusMessage(
                `Created internship application for ${created.company} — ${created.role} with structured job details.`
            );
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function handleAttachToExisting() {
        if (!fields) return;
        setError("");
        setStatusMessage("");

        if (!selectedApplicationId) {
            setError("Select an existing application to attach this job description to.");
            return;
        }

        const targetApp = applications.find(
            a => a._id === selectedApplicationId
        );
        if (!targetApp) {
            setError("Selected application was not found.");
            return;
        }

        setSaving(true);
        try {
            const payload = {
                jobDescription: jobDescription.trim(),
                structuredJobDetails: buildStructuredDetailsPayload(fields)
            };

            if (mergeCoreFields) {
                if (fields.workMode && fields.workMode !== "Not specified") {
                    payload.workMode = fields.workMode;
                }
                if (fields.deadline) {
                    payload.deadline = fields.deadline;
                }
                if (fields.applicationLink.trim()) {
                    payload.applicationLink = fields.applicationLink.trim();
                }
                if (fields.platform && fields.platform !== "Other") {
                    payload.platform = fields.platform;
                }
                if (fields.stipend !== "") {
                    payload.stipend = parseMonthlyStipendForApplication();
                }
            }

            const updated = await apiRequest(
                `${APPLICATIONS_API}/${selectedApplicationId}`,
                {
                    method: "PUT",
                    body: JSON.stringify(payload)
                }
            );

            onApplicationUpdated(updated);
            setStatusMessage(
                `Attached job description and structured details to ${updated.company} — ${updated.role}.`
            );
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    function handlePromoteInferredSkill(skill) {
        setFields(prev => {
            if (!prev) return prev;
            const alreadyRequired = prev.requiredTechnicalSkills.some(
                item => item.toLowerCase() === skill.toLowerCase()
            );
            return {
                ...prev,
                requiredTechnicalSkills: alreadyRequired
                    ? prev.requiredTechnicalSkills
                    : [...prev.requiredTechnicalSkills, skill],
                inferredSkills: prev.inferredSkills.filter(
                    item => item !== skill
                )
            };
        });
    }

    function handleGoToResumeAnalyzer() {
        if (!jobDescription.trim()) return;

        navigate("/resume-analyzer", {
            state: {
                prefillJobDescription: jobDescription.trim(),
                prefillApplicationId: selectedApplicationId || "",
                prefillRequiredSkills: fields?.requiredTechnicalSkills,
                prefillPreferredSkills: fields?.preferredTechnicalSkills,
                prefillInferredSkills: fields?.inferredSkills
            }
        });
    }

    function handleClear() {
        setJobDescription("");
        setFields(null);
        setSelectedApplicationId("");
        setError("");
        setStatusMessage("");
    }

    return (
        <div className="jd-analyzer-page">
            <div className="page-heading">
                <div>
                    <h1>Job Description Analyzer</h1>
                    <p>
                        Extract structured internship requirements, skills,
                        eligibility, stipend, and deadlines from any posting.
                    </p>
                </div>
            </div>

            {error && (
                <p className="error" role="alert">
                    {error}
                </p>
            )}

            {statusMessage && (
                <div className="success-banner" role="status">
                    <span>{statusMessage}</span>
                    <div className="success-actions">
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={() => navigate("/applications")}
                        >
                            View Applications
                        </button>
                        <button
                            type="button"
                            onClick={handleGoToResumeAnalyzer}
                        >
                            Analyze Resume Against This JD
                        </button>
                    </div>
                </div>
            )}

            <form onSubmit={handleAnalyze} className="form-grid jd-input-form">
                <label className="full-width">
                    Internship Job Description *
                    <textarea
                        name="jobDescription"
                        placeholder="Paste the full internship job description here (company, role, skills, stipend, eligibility, deadline, responsibilities...)"
                        value={jobDescription}
                        onChange={e => setJobDescription(e.target.value)}
                        rows={10}
                        maxLength={20000}
                    />
                </label>

                <div className="form-actions full-width">
                    <button type="submit" disabled={analyzing || saving}>
                        {analyzing ? "Analyzing..." : "Analyze Description"}
                    </button>

                    <button
                        type="button"
                        className="secondary-button"
                        onClick={handleClear}
                        disabled={analyzing || saving}
                    >
                        Clear
                    </button>
                </div>
            </form>

            {analyzing && (
                <div className="analytics-panel loading-panel">
                    <p>Extracting structured details from job description...</p>
                </div>
            )}

            {!analyzing && !fields && (
                <div className="empty-state">
                    <h3>Paste a job description to extract key details</h3>
                    <p>
                        Click <strong>Analyze Description</strong> to separate
                        required vs. preferred skills, detect monthly stipends vs.
                        annual salaries, check eligibility criteria, and create
                        or update an application.
                    </p>
                </div>
            )}

            {!analyzing && fields && (
                <section
                    className="jd-results"
                    aria-label="Extracted job description details"
                >
                    {/* MISSING & AMBIGUOUS WARNINGS */}

                    {(fields.missingFields.length > 0 ||
                        fields.ambiguities.length > 0) && (
                        <div className="analytics-panel jd-alerts-panel">
                            <h3>Review Missing & Ambiguous Details</h3>
                            {fields.ambiguities.length > 0 && (
                                <ul className="jd-warning-list">
                                    {fields.ambiguities.map((note, idx) => (
                                        <li key={idx} className="warning-text">
                                            {note}
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {fields.missingFields.length > 0 && (
                                <p className="muted-text">
                                    <strong>Not found in description:</strong>{" "}
                                    {fields.missingFields.join(", ")}. You can
                                    fill them in manually below before saving.
                                </p>
                            )}
                        </div>
                    )}

                    {/* EXTRACTED EDITABLE CARDS */}

                    <div className="analytics-grid">
                        {/* CARD 1: ROLE & LOGISTICS */}
                        <div className="analytics-panel jd-card">
                            <h3>Role & Logistics</h3>

                            <label>
                                <span className="field-label-row">
                                    Company Name *
                                    {!fields.company.trim() && (
                                        <span className="missing-badge">
                                            Missing
                                        </span>
                                    )}
                                </span>
                                <input
                                    type="text"
                                    name="extractedCompany"
                                    value={fields.company}
                                    placeholder="Enter company name"
                                    maxLength={100}
                                    onChange={e =>
                                        updateField("company", e.target.value)
                                    }
                                />
                            </label>

                            <label>
                                <span className="field-label-row">
                                    Internship Role *
                                    {!fields.role.trim() && (
                                        <span className="missing-badge">
                                            Missing
                                        </span>
                                    )}
                                </span>
                                <input
                                    type="text"
                                    name="extractedRole"
                                    value={fields.role}
                                    placeholder="Enter internship role"
                                    maxLength={100}
                                    onChange={e =>
                                        updateField("role", e.target.value)
                                    }
                                />
                            </label>

                            <div className="jd-two-col">
                                <label>
                                    <span className="field-label-row">
                                        Work Mode
                                        {fields.workMode ===
                                            "Not specified" && (
                                            <span className="missing-badge">
                                                Missing
                                            </span>
                                        )}
                                    </span>
                                    <select
                                        value={fields.workMode}
                                        onChange={e =>
                                            updateField(
                                                "workMode",
                                                e.target.value
                                            )
                                        }
                                    >
                                        {workModes.map(mode => (
                                            <option key={mode} value={mode}>
                                                {mode}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label>
                                    Platform
                                    <select
                                        value={fields.platform}
                                        onChange={e =>
                                            updateField(
                                                "platform",
                                                e.target.value
                                            )
                                        }
                                    >
                                        {platforms.map(platform => (
                                            <option
                                                key={platform}
                                                value={platform}
                                            >
                                                {platform}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>

                            <div className="jd-two-col">
                                <label>
                                    <span className="field-label-row">
                                        Location
                                        {!fields.location.trim() && (
                                            <span className="missing-badge">
                                                Missing
                                            </span>
                                        )}
                                    </span>
                                    <input
                                        type="text"
                                        value={fields.location}
                                        placeholder="e.g. Bengaluru, India"
                                        maxLength={150}
                                        onChange={e =>
                                            updateField(
                                                "location",
                                                e.target.value
                                            )
                                        }
                                    />
                                </label>

                                <label>
                                    <span className="field-label-row">
                                        Internship Duration
                                        {!fields.duration.trim() && (
                                            <span className="missing-badge">
                                                Missing
                                            </span>
                                        )}
                                    </span>
                                    <input
                                        type="text"
                                        value={fields.duration}
                                        placeholder="e.g. 6 months"
                                        maxLength={120}
                                        onChange={e =>
                                            updateField(
                                                "duration",
                                                e.target.value
                                            )
                                        }
                                    />
                                </label>
                            </div>

                            <label>
                                <span className="field-label-row">
                                    Application Link
                                    {!fields.applicationLink.trim() && (
                                        <span className="missing-badge">
                                            Missing
                                        </span>
                                    )}
                                </span>
                                <input
                                    type="url"
                                    value={fields.applicationLink}
                                    placeholder="https://company.com/careers"
                                    maxLength={2048}
                                    onChange={e =>
                                        updateField(
                                            "applicationLink",
                                            e.target.value
                                        )
                                    }
                                />
                            </label>
                        </div>

                        {/* CARD 2: COMPENSATION & DEADLINE */}
                        <div className="analytics-panel jd-card">
                            <h3>Compensation & Timeline</h3>

                            <label>
                                <span className="field-label-row">
                                    Monthly Stipend (Numeric, ₹)
                                    {fields.stipend === "" && (
                                        <span className="missing-badge">
                                            {fields.stipendType ===
                                            "annual_excluded"
                                                ? "Annual Excluded"
                                                : fields.stipendType ===
                                                  "ambiguous"
                                                ? "Ambiguous"
                                                : "Missing"}
                                        </span>
                                    )}
                                </span>
                                <input
                                    type="number"
                                    name="extractedStipend"
                                    min="0"
                                    step="1"
                                    value={fields.stipend}
                                    placeholder="Enter monthly stipend (e.g. 20000)"
                                    onChange={e =>
                                        updateField("stipend", e.target.value)
                                    }
                                />
                            </label>

                            {fields.stipendNote && (
                                <p className="info-banner" role="note">
                                    {fields.stipendNote}
                                </p>
                            )}

                            <label>
                                Extracted Stipend / Range Text
                                <input
                                    type="text"
                                    value={fields.stipendText}
                                    placeholder="e.g. ₹15,000 - ₹25,000 / month"
                                    maxLength={150}
                                    onChange={e =>
                                        updateField(
                                            "stipendText",
                                            e.target.value
                                        )
                                    }
                                />
                            </label>

                            <label>
                                <span className="field-label-row">
                                    Application Deadline
                                    {!fields.deadline && (
                                        <span className="missing-badge">
                                            {fields.deadlineStatus ===
                                            "ambiguous"
                                                ? "Ambiguous"
                                                : "Missing"}
                                        </span>
                                    )}
                                </span>
                                <input
                                    type="date"
                                    name="extractedDeadline"
                                    value={fields.deadline}
                                    onChange={e =>
                                        updateField("deadline", e.target.value)
                                    }
                                />
                            </label>

                            {fields.deadlineNote && (
                                <p className="info-banner" role="note">
                                    {fields.deadlineNote}
                                </p>
                            )}

                            <label>
                                <span className="field-label-row">
                                    Minimum CGPA or Percentage
                                    {!fields.minimumCgpaOrPercentage.trim() && (
                                        <span className="missing-badge">
                                            Missing
                                        </span>
                                    )}
                                </span>
                                <input
                                    type="text"
                                    value={fields.minimumCgpaOrPercentage}
                                    placeholder="e.g. 7.5 CGPA or 75%"
                                    maxLength={120}
                                    onChange={e =>
                                        updateField(
                                            "minimumCgpaOrPercentage",
                                            e.target.value
                                        )
                                    }
                                />
                            </label>
                        </div>
                    </div>

                    {/* CARD 3: SKILLS (REQUIRED, PREFERRED, SOFT) */}
                    <div className="analytics-panel jd-card">
                        <h3>Extracted Skills (Normalized & Editable)</h3>

                        <div className="jd-skills-grid">
                            <EditableTagList
                                label="Required Technical Skills"
                                items={fields.requiredTechnicalSkills}
                                variant="required-skill"
                                placeholder="Add required technical skill..."
                                missingMessage="No required technical skills detected."
                                onChange={next =>
                                    updateField("requiredTechnicalSkills", next)
                                }
                            />

                            <EditableTagList
                                label="Preferred Technical Skills"
                                items={fields.preferredTechnicalSkills}
                                variant="preferred-skill"
                                placeholder="Add preferred technical skill..."
                                missingMessage="No preferred / nice-to-have skills specified."
                                onChange={next =>
                                    updateField(
                                        "preferredTechnicalSkills",
                                        next
                                    )
                                }
                            />

                            <EditableTagList
                                label="Soft Skills"
                                items={fields.softSkills}
                                variant="soft-skill"
                                placeholder="Add soft skill..."
                                missingMessage="No soft skills detected."
                                onChange={next =>
                                    updateField("softSkills", next)
                                }
                            />
                        </div>

                        <div className="inferred-skills-section">
                            <EditableTagList
                                label="Inferred Skills (from Responsibilities / Role Description)"
                                items={fields.inferredSkills}
                                variant="inferred-skill"
                                placeholder="Add inferred skill..."
                                missingMessage="No extra inferred skills outside required/preferred sections."
                                helperText="Informational only — not treated as mandatory or included in Required Skill Coverage unless you promote them."
                                promoteLabel="Promote to Required"
                                onPromote={handlePromoteInferredSkill}
                                onChange={next =>
                                    updateField("inferredSkills", next)
                                }
                            />
                        </div>
                    </div>

                    {/* CARD 4: ELIGIBILITY & SELECTION PROCESS */}
                    <div className="analytics-grid">
                        <div className="analytics-panel jd-card">
                            <h3>Eligibility Criteria</h3>

                            <EditableTagList
                                label="Educational Qualifications"
                                items={fields.educationalQualifications}
                                variant="neutral"
                                placeholder="e.g. B.Tech, Computer Science..."
                                missingMessage="No degree or branch qualifications mentioned."
                                onChange={next =>
                                    updateField(
                                        "educationalQualifications",
                                        next
                                    )
                                }
                            />

                            <EditableTagList
                                label="Eligible Academic Years"
                                items={fields.eligibleAcademicYears}
                                variant="neutral"
                                placeholder="e.g. Pre-final year, 2027 batch..."
                                missingMessage="No eligible batch or academic year specified."
                                onChange={next =>
                                    updateField("eligibleAcademicYears", next)
                                }
                            />
                        </div>

                        <div className="analytics-panel jd-card">
                            <h3>Selection Process & Responsibilities</h3>

                            <EditableTagList
                                label="Selection Process"
                                items={fields.selectionProcess}
                                variant="neutral"
                                placeholder="e.g. Online Assessment, Technical Interview..."
                                missingMessage="No selection rounds mentioned."
                                onChange={next =>
                                    updateField("selectionProcess", next)
                                }
                            />

                            <label>
                                <span className="field-label-row">
                                    Responsibilities (one per line)
                                    {!fields.responsibilitiesText.trim() && (
                                        <span className="missing-badge">
                                            Missing
                                        </span>
                                    )}
                                </span>
                                <textarea
                                    rows={6}
                                    value={fields.responsibilitiesText}
                                    placeholder="Enter internship responsibilities, one per line..."
                                    onChange={e =>
                                        updateField(
                                            "responsibilitiesText",
                                            e.target.value
                                        )
                                    }
                                />
                            </label>
                        </div>
                    </div>

                    {/* ACTIONS BAR */}
                    <div className="analytics-panel jd-actions-panel">
                        <h3>Next Actions</h3>

                        <div className="jd-action-controls">
                            <div className="jd-attach-box">
                                <label>
                                    Existing Application (for attaching details)
                                    <select
                                        value={selectedApplicationId}
                                        onChange={e =>
                                            setSelectedApplicationId(
                                                e.target.value
                                            )
                                        }
                                    >
                                        <option value="">
                                            Select an existing application...
                                        </option>
                                        {applications.map(app => (
                                            <option
                                                key={app._id}
                                                value={app._id}
                                            >
                                                {app.company} — {app.role}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label className="checkbox-row">
                                    <input
                                        type="checkbox"
                                        checked={mergeCoreFields}
                                        onChange={e =>
                                            setMergeCoreFields(e.target.checked)
                                        }
                                    />
                                    <span>
                                        Also update stipend, work mode,
                                        deadline, platform, and link on the
                                        selected application
                                    </span>
                                </label>
                            </div>

                            <div className="jd-action-buttons">
                                <button
                                    type="button"
                                    disabled={saving}
                                    onClick={handleCreateApplication}
                                >
                                    {saving
                                        ? "Saving..."
                                        : "Create New Application"}
                                </button>

                                <button
                                    type="button"
                                    className="secondary-button"
                                    disabled={saving || !selectedApplicationId}
                                    onClick={handleAttachToExisting}
                                >
                                    Attach to Existing Application
                                </button>

                                <button
                                    type="button"
                                    className="secondary-button"
                                    disabled={saving}
                                    onClick={handleGoToResumeAnalyzer}
                                >
                                    Analyze Resume Compatibility
                                </button>
                            </div>
                        </div>
                    </div>
                </section>
            )}
        </div>
    );
}

export default JobDescriptionAnalyzer;
