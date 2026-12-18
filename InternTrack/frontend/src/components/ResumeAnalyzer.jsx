import { useCallback, useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { RESUME_ANALYZER_API, apiRequest } from "../api/client";
import ResumeResults from "./ResumeResults";
import AnalysisHistory from "./AnalysisHistory";

const MAX_PDF_BYTES = 5 * 1024 * 1024;

function ResumeAnalyzer({ applications }) {
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const initialAppId =
        location.state?.prefillApplicationId ||
        searchParams.get("applicationId") ||
        "";
    const initialJdPrefill = location.state?.prefillJobDescription || "";

    const [resumeMode, setResumeMode] = useState("pdf");
    const [resumeFile, setResumeFile] = useState(null);
    const [resumeText, setResumeText] = useState("");
    const [resumeLabel, setResumeLabel] = useState("");

    const [selectedApplicationId, setSelectedApplicationId] = useState(
        initialAppId
    );
    const [jobDescription, setJobDescription] = useState(() => {
        if (initialJdPrefill) return initialJdPrefill;
        if (!initialAppId) return "";
        const app = applications.find(item => item._id === initialAppId);
        return (app?.jobDescription || "").trim();
    });
    const [requiredSkillsOverride, setRequiredSkillsOverride] = useState(
        () => location.state?.prefillRequiredSkills || null
    );
    const [preferredSkillsOverride, setPreferredSkillsOverride] = useState(
        () => location.state?.prefillPreferredSkills || null
    );
    const [inferredSkillsOverride, setInferredSkillsOverride] = useState(
        () => location.state?.prefillInferredSkills || null
    );
    const [missingAppDescription, setMissingAppDescription] = useState(() => {
        if (initialJdPrefill || !initialAppId) return false;
        const app = applications.find(item => item._id === initialAppId);
        return Boolean(app && !(app.jobDescription || "").trim());
    });

    // Privacy default: unchecked by default
    const [saveToHistory, setSaveToHistory] = useState(Boolean(initialAppId));
    const [saveResumeText, setSaveResumeText] = useState(false);

    const [analyzing, setAnalyzing] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [activeResult, setActiveResult] = useState(null);
    const [isSavedView, setIsSavedView] = useState(false);

    const [analyses, setAnalyses] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(true);
    const [filterApplicationId, setFilterApplicationId] = useState("");

    const [baselineId, setBaselineId] = useState("");
    const [revisedId, setRevisedId] = useState("");
    const [comparison, setComparison] = useState(null);
    const [comparing, setComparing] = useState(false);

    const buildHistoryUrl = useCallback(appFilterId => {
        return appFilterId
            ? `${RESUME_ANALYZER_API}/analyses?applicationId=${encodeURIComponent(
                  appFilterId
              )}`
            : `${RESUME_ANALYZER_API}/analyses`;
    }, []);

    const refreshHistory = useCallback(
        async (appFilterId = filterApplicationId) => {
            setLoadingHistory(true);
            try {
                const list = await apiRequest(buildHistoryUrl(appFilterId));
                setAnalyses(list);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoadingHistory(false);
            }
        },
        [filterApplicationId, buildHistoryUrl]
    );

    useEffect(() => {
        let cancelled = false;

        apiRequest(buildHistoryUrl(filterApplicationId))
            .then(list => {
                if (!cancelled) {
                    setAnalyses(list);
                }
            })
            .catch(err => {
                if (!cancelled) {
                    setError(err.message);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoadingHistory(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [filterApplicationId, buildHistoryUrl]);

    function handleApplicationChange(event) {
        const nextId = event.target.value;
        setSelectedApplicationId(nextId);
        setRequiredSkillsOverride(null);
        setPreferredSkillsOverride(null);
        setInferredSkillsOverride(null);
        setError("");

        if (nextId) {
            setSaveToHistory(true);
            const matchedApp = applications.find(app => app._id === nextId);
            const savedJd = (matchedApp?.jobDescription || "").trim();

            if (savedJd) {
                setJobDescription(savedJd);
                setMissingAppDescription(false);
            } else {
                setJobDescription("");
                setMissingAppDescription(true);
            }
        } else {
            setSaveToHistory(false);
            setSaveResumeText(false);
            setMissingAppDescription(false);
        }
    }

    function handleFileChange(event) {
        setError("");
        const file = event.target.files?.[0] || null;
        if (!file) {
            setResumeFile(null);
            return;
        }

        if (file.size > MAX_PDF_BYTES) {
            setResumeFile(null);
            setError(
                "PDF file exceeds the 5 MB size limit. Please choose a smaller PDF or paste your resume text instead."
            );
            return;
        }

        setResumeFile(file);
    }

    async function runAnalysis({ forceSave = null } = {}) {
        setError("");
        setComparison(null);

        const shouldSave =
            forceSave !== null
                ? forceSave
                : Boolean(saveToHistory && selectedApplicationId);

        if (shouldSave && !selectedApplicationId) {
            setError(
                "Please select an existing internship application to save this analysis."
            );
            return;
        }

        if (resumeMode === "pdf" && !resumeFile) {
            setError(
                "Please upload a PDF resume or switch to Paste Text mode."
            );
            return;
        }

        if (resumeMode === "text" && !resumeText.trim()) {
            setError("Please paste your resume text before analyzing.");
            return;
        }

        if (!jobDescription.trim()) {
            setError(
                selectedApplicationId
                    ? "The selected application has no saved job description. Please paste the job description text below."
                    : "Please select an internship application with a job description or paste the job description text."
            );
            return;
        }

        setAnalyzing(true);
        setBusy(true);

        try {
            let response;

            if (resumeMode === "pdf") {
                const formData = new FormData();
                formData.append("resumePdf", resumeFile);
                formData.append("jobDescription", jobDescription);
                formData.append("save", String(shouldSave));
                formData.append(
                    "saveResumeText",
                    String(Boolean(shouldSave && saveResumeText))
                );
                if (selectedApplicationId) {
                    formData.append("applicationId", selectedApplicationId);
                }
                if (Array.isArray(requiredSkillsOverride)) {
                    formData.append(
                        "requiredSkills",
                        JSON.stringify(requiredSkillsOverride)
                    );
                }
                if (Array.isArray(preferredSkillsOverride)) {
                    formData.append(
                        "preferredSkills",
                        JSON.stringify(preferredSkillsOverride)
                    );
                }
                if (Array.isArray(inferredSkillsOverride)) {
                    formData.append(
                        "inferredSkills",
                        JSON.stringify(inferredSkillsOverride)
                    );
                }

                response = await apiRequest(`${RESUME_ANALYZER_API}/analyze`, {
                    method: "POST",
                    body: formData
                });
            } else {
                response = await apiRequest(`${RESUME_ANALYZER_API}/analyze`, {
                    method: "POST",
                    body: JSON.stringify({
                        applicationId: selectedApplicationId || undefined,
                        resumeText,
                        resumeLabel: resumeLabel.trim() || undefined,
                        jobDescription,
                        requiredSkills: requiredSkillsOverride || undefined,
                        preferredSkills: preferredSkillsOverride || undefined,
                        inferredSkills: inferredSkillsOverride || undefined,
                        save: shouldSave,
                        saveResumeText: Boolean(shouldSave && saveResumeText)
                    })
                });
            }

            setActiveResult(response.analysis);
            setIsSavedView(Boolean(response.saved));

            if (response.saved) {
                await refreshHistory(filterApplicationId);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setAnalyzing(false);
            setBusy(false);
        }
    }

    function handleSubmit(event) {
        event.preventDefault();
        runAnalysis();
    }

    async function handleViewAnalysis(analysisId) {
        setError("");
        setBusy(true);

        try {
            const loaded = await apiRequest(
                `${RESUME_ANALYZER_API}/analyses/${analysisId}`
            );
            setActiveResult(loaded);
            setIsSavedView(true);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleDeleteAnalysis(analysisId) {
        const confirmed = window.confirm(
            "Delete this saved resume analysis?"
        );
        if (!confirmed) return;

        setError("");
        setBusy(true);

        try {
            await apiRequest(`${RESUME_ANALYZER_API}/analyses/${analysisId}`, {
                method: "DELETE"
            });

            setAnalyses(prev => prev.filter(item => item._id !== analysisId));

            if (activeResult?._id === analysisId) {
                setActiveResult(null);
                setIsSavedView(false);
            }

            if (baselineId === analysisId) setBaselineId("");
            if (revisedId === analysisId) setRevisedId("");
            if (
                comparison &&
                (comparison.baseline?._id === analysisId ||
                    comparison.revised?._id === analysisId)
            ) {
                setComparison(null);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleCompare() {
        setError("");
        setComparing(true);

        try {
            const result = await apiRequest(
                `${RESUME_ANALYZER_API}/compare?baselineId=${encodeURIComponent(
                    baselineId
                )}&revisedId=${encodeURIComponent(revisedId)}`
            );
            setComparison(result);
        } catch (err) {
            setComparison(null);
            setError(err.message);
        } finally {
            setComparing(false);
        }
    }

    function handleClear() {
        setResumeFile(null);
        setResumeText("");
        setResumeLabel("");
        setError("");
        setActiveResult(null);
        setIsSavedView(false);
        if (!selectedApplicationId) {
            setJobDescription("");
        }
    }

    return (
        <div className="analyzer-page">
            <div className="page-heading">
                <div>
                    <h1>Resume Compatibility Analyzer</h1>
                    <p>
                        Compare your resume against an internship job
                        description using local skill and text overlap analysis.
                    </p>
                </div>
            </div>

            {error && (
                <p className="error" role="alert">
                    {error}
                </p>
            )}

            <form onSubmit={handleSubmit} className="form-grid analyzer-form">
                {/* RESUME INPUT */}

                <div className="analyzer-column">
                    <div className="column-header">
                        <h2>1. Your Resume</h2>
                        <div className="mode-toggle" role="group">
                            <button
                                type="button"
                                className={
                                    resumeMode === "pdf"
                                        ? "mode-btn active"
                                        : "mode-btn"
                                }
                                onClick={() => {
                                    setResumeMode("pdf");
                                    setError("");
                                }}
                            >
                                Upload PDF
                            </button>
                            <button
                                type="button"
                                className={
                                    resumeMode === "text"
                                        ? "mode-btn active"
                                        : "mode-btn"
                                }
                                onClick={() => {
                                    setResumeMode("text");
                                    setError("");
                                }}
                            >
                                Paste Text
                            </button>
                        </div>
                    </div>

                    {resumeMode === "pdf" ? (
                        <label className="upload-box">
                            <span>
                                {resumeFile
                                    ? `Selected: ${resumeFile.name} (${Math.max(
                                          1,
                                          Math.round(resumeFile.size / 1024)
                                      )} KB)`
                                    : "Choose a PDF resume (max 5 MB)"}
                            </span>
                            <input
                                type="file"
                                accept=".pdf,application/pdf"
                                onChange={handleFileChange}
                            />
                            <small className="muted-text">
                                Processed in memory only. Your original PDF file
                                is never stored on the server.
                            </small>
                        </label>
                    ) : (
                        <>
                            <label>
                                Version Label (Optional)
                                <input
                                    type="text"
                                    placeholder="e.g. Resume v2 - Backend focus"
                                    value={resumeLabel}
                                    onChange={e =>
                                        setResumeLabel(e.target.value)
                                    }
                                    maxLength={150}
                                />
                            </label>

                            <label>
                                Resume Text *
                                <textarea
                                    placeholder="Paste your resume text here..."
                                    value={resumeText}
                                    onChange={e =>
                                        setResumeText(e.target.value)
                                    }
                                    rows={8}
                                    maxLength={50000}
                                />
                            </label>
                        </>
                    )}
                </div>

                {/* JOB DESCRIPTION INPUT */}

                <div className="analyzer-column">
                    <h2>2. Target Job Description</h2>

                    <label>
                        Select Existing Internship Application
                        <select
                            value={selectedApplicationId}
                            onChange={handleApplicationChange}
                        >
                            <option value="">
                                Custom / Paste Job Description Only
                            </option>
                            {applications.map(app => (
                                <option key={app._id} value={app._id}>
                                    {app.company} — {app.role}
                                </option>
                            ))}
                        </select>
                    </label>

                    {missingAppDescription && (
                        <p className="info-banner" role="status">
                            This application has no saved job description yet.
                            Please paste the job description below.
                        </p>
                    )}

                    <label>
                        Job Description Text *
                        <textarea
                            placeholder="Paste the internship job description, required skills, and responsibilities..."
                            value={jobDescription}
                            onChange={e => {
                                setJobDescription(e.target.value);
                                setRequiredSkillsOverride(null);
                                setPreferredSkillsOverride(null);
                                setInferredSkillsOverride(null);
                                if (e.target.value.trim()) {
                                    setMissingAppDescription(false);
                                }
                            }}
                            rows={8}
                            maxLength={20000}
                        />
                    </label>
                </div>

                {/* PRIVACY & SAVE OPTIONS */}

                <div className="full-width analyzer-options">
                    <label className="checkbox-row">
                        <input
                            type="checkbox"
                            checked={saveToHistory && Boolean(selectedApplicationId)}
                            disabled={!selectedApplicationId}
                            onChange={e => {
                                setSaveToHistory(e.target.checked);
                                if (!e.target.checked) {
                                    setSaveResumeText(false);
                                }
                            }}
                        />
                        <span>
                            Save analysis results to the selected application's
                            history (stores a snapshot of the job description)
                        </span>
                    </label>

                    <label className="checkbox-row">
                        <input
                            type="checkbox"
                            checked={saveResumeText}
                            disabled={!saveToHistory || !selectedApplicationId}
                            onChange={e => setSaveResumeText(e.target.checked)}
                        />
                        <span>
                            Also save extracted resume text for future reference
                            (optional — unchecked by default for privacy)
                        </span>
                    </label>
                </div>

                <div className="form-actions full-width">
                    <button type="submit" disabled={analyzing || busy}>
                        {analyzing ? "Analyzing..." : "Analyze Compatibility"}
                    </button>

                    <button
                        type="button"
                        className="secondary-button"
                        onClick={handleClear}
                        disabled={analyzing || busy}
                    >
                        Clear
                    </button>
                </div>
            </form>

            {analyzing && (
                <div className="analytics-panel loading-panel">
                    <p>
                        Extracting skills and calculating local text
                        similarity...
                    </p>
                </div>
            )}

            {!analyzing && !activeResult && (
                <div className="empty-state">
                    <h3>Ready to analyze your resume</h3>
                    <p>
                        Upload a PDF or paste your resume text alongside a job
                        description to see matched skills, missing skills, and
                        actionable recommendations.
                    </p>
                </div>
            )}

            <ResumeResults
                analysis={activeResult}
                isSavedView={isSavedView}
                canSaveUnsaved={Boolean(selectedApplicationId)}
                busy={busy}
                onSaveUnsaved={() => runAnalysis({ forceSave: true })}
            />

            <AnalysisHistory
                analyses={analyses}
                applications={applications}
                filterApplicationId={filterApplicationId}
                selectedAnalysisId={isSavedView ? activeResult?._id : ""}
                baselineId={baselineId}
                revisedId={revisedId}
                comparison={comparison}
                loadingHistory={loadingHistory}
                comparing={comparing}
                busy={busy}
                onFilterChange={setFilterApplicationId}
                onSelectAnalysis={handleViewAnalysis}
                onDeleteAnalysis={handleDeleteAnalysis}
                onBaselineChange={setBaselineId}
                onRevisedChange={setRevisedId}
                onCompare={handleCompare}
            />
        </div>
    );
}

export default ResumeAnalyzer;
