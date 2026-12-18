import { useNavigate } from "react-router-dom";

function SkillRing({ score }) {
    const radius = 48;
    const circumference = 2 * Math.PI * radius;
    const isAvailable = score !== null && score !== undefined;
    const clampedScore = isAvailable ? Math.max(0, Math.min(100, score)) : 0;
    const offset = circumference - (clampedScore / 100) * circumference;

    return (
        <div className="skill-ring-wrapper">
            <svg
                viewBox="0 0 120 120"
                className="skill-ring-svg"
                role="img"
                aria-label={
                    isAvailable
                        ? `Skill match score: ${clampedScore} percent`
                        : "Skill match score: Not available"
                }
            >
                <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    className="skill-ring-track"
                />
                {isAvailable && (
                    <circle
                        cx="60"
                        cy="60"
                        r={radius}
                        className="skill-ring-progress"
                        strokeDasharray={circumference}
                        strokeDashoffset={offset}
                        transform="rotate(-90 60 60)"
                    />
                )}
                <text
                    x="60"
                    y="60"
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="skill-ring-text"
                >
                    {isAvailable ? `${clampedScore}%` : "N/A"}
                </text>
            </svg>
        </div>
    );
}

function ResumeResults({
    analysis,
    isSavedView,
    canSaveUnsaved,
    busy,
    onSaveUnsaved
}) {
    const navigate = useNavigate();

    if (!analysis) {
        return null;
    }

    const {
        skillMatchScore,
        documentSimilarityScore,
        matchedSkills = [],
        missingSkills = [],
        extraResumeSkills = [],
        resumeSkills = [],
        jobSkills = [],
        skillClassificationAvailable = false,
        requiredSkillCoverage = null,
        preferredSkillCoverage = null,
        inferredSkillCoverage = null,
        recommendations = [],
        resumeLabel,
        applicationSnapshot,
        resumeTextSaved,
        resumeText,
        jobDescriptionSnapshot,
        disclaimer
    } = analysis;

    const skillMatchLabel =
        skillMatchScore === null || skillMatchScore === undefined
            ? "Not available"
            : `${skillMatchScore}%`;

    return (
        <section className="analyzer-results" aria-label="Analysis results">
            <div className="results-header">
                <div>
                    <h2>Compatibility Analysis Results</h2>
                    <p className="results-meta">
                        Resume: <strong>{resumeLabel}</strong>
                        {applicationSnapshot && (
                            <>
                                {" "}• Role:{" "}
                                <strong>
                                    {applicationSnapshot.company} —{" "}
                                    {applicationSnapshot.role}
                                </strong>
                            </>
                        )}
                    </p>
                </div>

                <div className="success-actions">
                    {resumeSkills.length > 0 && (
                        <button
                            type="button"
                            className="secondary-button"
                            disabled={busy}
                            onClick={() =>
                                navigate("/skill-intelligence", {
                                    state: {
                                        tab: "profile",
                                        prefillImportSkills: resumeSkills,
                                        importSourceLabel: `${resumeLabel}${
                                            applicationSnapshot
                                                ? ` (${applicationSnapshot.company})`
                                                : ""
                                        }`
                                    }
                                })
                            }
                        >
                            Review & Import Detected Skills ({resumeSkills.length})
                        </button>
                    )}

                    {!isSavedView && canSaveUnsaved && (
                        <button
                            type="button"
                            onClick={onSaveUnsaved}
                            disabled={busy}
                        >
                            {busy ? "Saving..." : "Save Analysis to History"}
                        </button>
                    )}
                </div>
            </div>

            {/* TWO SEPARATE SCORES (NEVER BLENDED) */}

            <div className="score-comparison-grid">
                <div className="score-card">
                    <div className="score-card-body">
                        <SkillRing score={skillMatchScore} />

                        <div>
                            <p className="score-label">Skill Match</p>
                            <h3 className="score-value">{skillMatchLabel}</h3>
                            <p className="score-caption">
                                {jobSkills.length === 0
                                    ? "No tracked skill keywords were detected in this job description."
                                    : `${matchedSkills.length} of ${jobSkills.length} detected job description skills matched`}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="score-card">
                    <p className="score-label">
                        Document Similarity (TF-IDF Cosine)
                    </p>
                    <h3 className="score-value">{documentSimilarityScore}%</h3>
                    <div className="chart-track similarity-track">
                        <div
                            className="chart-fill similarity-fill"
                            style={{ width: `${documentSimilarityScore}%` }}
                        />
                    </div>
                    <p className="score-caption">
                        Measures overall wording and topic overlap between the
                        two documents using smoothed TF-IDF vectors.
                    </p>
                </div>
            </div>

            <p className="estimate-disclaimer" role="note">
                {disclaimer ||
                    "These scores are estimates of text and skill overlap. They are not ATS scores or hiring probabilities."}
            </p>

            {/* REQUIRED VS PREFERRED COVERAGE (WHEN CLASSIFICATION IS AVAILABLE) */}

            {skillClassificationAvailable &&
                (requiredSkillCoverage || preferredSkillCoverage) && (
                    <div
                        className="analytics-grid"
                        aria-label="Required and preferred skill coverage"
                    >
                        <div className="analytics-panel">
                            <h3>Required Skill Coverage</h3>
                            {requiredSkillCoverage &&
                            requiredSkillCoverage.total > 0 ? (
                                <>
                                    <div className="chart-label">
                                        <span>
                                            {requiredSkillCoverage.matched.length}{" "}
                                            of {requiredSkillCoverage.total}{" "}
                                            required skills matched
                                        </span>
                                        <strong>
                                            {requiredSkillCoverage.score}%
                                        </strong>
                                    </div>
                                    <div className="chart-track">
                                        <div
                                            className="chart-fill"
                                            style={{
                                                width: `${requiredSkillCoverage.score}%`,
                                                background: "#2563eb"
                                            }}
                                        />
                                    </div>
                                    <div className="skill-chips coverage-chips">
                                        {requiredSkillCoverage.matched.map(
                                            skill => (
                                                <span
                                                    key={skill}
                                                    className="skill-chip matched"
                                                >
                                                    ✓ {skill}
                                                </span>
                                            )
                                        )}
                                        {requiredSkillCoverage.missing.map(
                                            skill => (
                                                <span
                                                    key={skill}
                                                    className="skill-chip missing"
                                                >
                                                    ! {skill}
                                                </span>
                                            )
                                        )}
                                    </div>
                                </>
                            ) : (
                                <p className="muted-text">
                                    No specific required technical skills were
                                    isolated.
                                </p>
                            )}
                        </div>

                        <div className="analytics-panel">
                            <h3>Preferred Skill Coverage</h3>
                            {preferredSkillCoverage &&
                            preferredSkillCoverage.total > 0 ? (
                                <>
                                    <div className="chart-label">
                                        <span>
                                            {
                                                preferredSkillCoverage.matched
                                                    .length
                                            }{" "}
                                            of {preferredSkillCoverage.total}{" "}
                                            preferred skills matched
                                        </span>
                                        <strong>
                                            {preferredSkillCoverage.score}%
                                        </strong>
                                    </div>
                                    <div className="chart-track">
                                        <div
                                            className="chart-fill"
                                            style={{
                                                width: `${preferredSkillCoverage.score}%`,
                                                background: "#0ea5e9"
                                            }}
                                        />
                                    </div>
                                    <div className="skill-chips coverage-chips">
                                        {preferredSkillCoverage.matched.map(
                                            skill => (
                                                <span
                                                    key={skill}
                                                    className="skill-chip matched"
                                                >
                                                    ✓ {skill}
                                                </span>
                                            )
                                        )}
                                        {preferredSkillCoverage.missing.map(
                                            skill => (
                                                <span
                                                    key={skill}
                                                    className="skill-chip missing"
                                                >
                                                    ! {skill}
                                                </span>
                                            )
                                        )}
                                    </div>
                                </>
                            ) : (
                                <p className="muted-text">
                                    No preferred / bonus skills were specified
                                    in this description.
                                </p>
                            )}
                        </div>
                    </div>
                )}

            {/* INFERRED SKILLS (INFORMATIONAL ONLY — NOT IN REQUIRED COVERAGE) */}

            {skillClassificationAvailable &&
                inferredSkillCoverage &&
                inferredSkillCoverage.total > 0 && (
                    <div
                        className="analytics-panel"
                        aria-label="Inferred skills from responsibilities"
                    >
                        <h3>
                            Inferred Skills from Responsibilities / Role (
                            {inferredSkillCoverage.total})
                        </h3>
                        <p className="muted-text">
                            Detected in responsibilities or role descriptions.
                            Informational only — excluded from Required Skill
                            Coverage unless promoted in Job Description
                            Analyzer.
                        </p>
                        <div className="skill-chips coverage-chips">
                            {inferredSkillCoverage.matched.map(skill => (
                                <span
                                    key={skill}
                                    className="skill-chip matched"
                                >
                                    ✓ {skill}
                                </span>
                            ))}
                            {inferredSkillCoverage.missing.map(skill => (
                                <span
                                    key={skill}
                                    className="skill-chip inferred-muted"
                                >
                                    ○ {skill}
                                </span>
                            ))}
                        </div>
                    </div>
                )}

            {/* SKILLS BREAKDOWN */}

            <div className="analytics-grid">
                <div className="analytics-panel">
                    <h3>
                        Matched Skills ({matchedSkills.length})
                    </h3>

                    {matchedSkills.length === 0 ? (
                        <p className="muted-text">
                            No overlapping skills from the shared dictionary were
                            found.
                        </p>
                    ) : (
                        <div className="skill-chips">
                            {matchedSkills.map(skill => (
                                <span
                                    key={skill}
                                    className="skill-chip matched"
                                >
                                    <span aria-hidden="true">✓</span> Matched:{" "}
                                    {skill}
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                <div className="analytics-panel">
                    <h3>
                        Missing Skills ({missingSkills.length})
                    </h3>

                    {missingSkills.length === 0 ? (
                        <p className="muted-text">
                            {jobSkills.length === 0
                                ? "No tracked skills were found in the job description."
                                : "All tracked skills found in the job description appear in your resume."}
                        </p>
                    ) : (
                        <div className="skill-chips">
                            {missingSkills.map(skill => (
                                <span
                                    key={skill}
                                    className="skill-chip missing"
                                >
                                    <span aria-hidden="true">!</span> Missing:{" "}
                                    {skill}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {extraResumeSkills.length > 0 && (
                <div className="analytics-panel">
                    <h3>
                        Additional Skills Found in Your Resume (
                        {extraResumeSkills.length})
                    </h3>
                    <div className="skill-chips">
                        {extraResumeSkills.map(skill => (
                            <span key={skill} className="skill-chip extra">
                                <span aria-hidden="true">+</span> Resume:{" "}
                                {skill}
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {/* HONEST RECOMMENDATIONS */}

            <div className="analytics-panel">
                <h3>Actionable Recommendations</h3>
                <div className="recommendations-list">
                    {recommendations.map((rec, index) => (
                        <div
                            key={`${rec.category}-${index}`}
                            className={`action-item recommendation-${rec.priority || "medium"}`}
                        >
                            <div className="recommendation-head">
                                <span className="recommendation-badge">
                                    {rec.category}
                                </span>
                                <strong>{rec.title}</strong>
                            </div>
                            <p>{rec.message}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* SNAPSHOT / PRIVACY METADATA */}

            {isSavedView && (
                <div className="analytics-panel snapshot-panel">
                    <h3>Saved Record Details</h3>
                    <p className="muted-text">
                        {resumeTextSaved
                            ? "Opt-in resume text is saved with this record."
                            : "Privacy mode: resume text was not stored for this record."}
                    </p>
                    {resumeTextSaved && resumeText && (
                        <details>
                            <summary>View saved resume text</summary>
                            <pre className="snapshot-text">{resumeText}</pre>
                        </details>
                    )}
                    <details>
                        <summary>View job description snapshot</summary>
                        <pre className="snapshot-text">
                            {jobDescriptionSnapshot}
                        </pre>
                    </details>
                </div>
            )}
        </section>
    );
}

export default ResumeResults;
