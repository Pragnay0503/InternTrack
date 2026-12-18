import { formatDate } from "../utils/dateUtils";

function formatDelta(delta) {
    if (delta === null || delta === undefined) {
        return "N/A";
    }
    if (delta > 0) return `+${delta}%`;
    return `${delta}%`;
}

function AnalysisHistory({
    analyses,
    applications,
    filterApplicationId,
    selectedAnalysisId,
    baselineId,
    revisedId,
    comparison,
    loadingHistory,
    comparing,
    busy,
    onFilterChange,
    onSelectAnalysis,
    onDeleteAnalysis,
    onBaselineChange,
    onRevisedChange,
    onCompare
}) {
    return (
        <section className="history-section" aria-label="Analysis history">
            <div className="history-header">
                <div>
                    <h2>Saved Analyses & Revision Comparison</h2>
                    <p className="muted-text">
                        Compare revisions analyzed against the same job
                        description snapshot.
                    </p>
                </div>

                <select
                    aria-label="Filter analyses by application"
                    value={filterApplicationId}
                    onChange={e => onFilterChange(e.target.value)}
                >
                    <option value="">All Applications</option>
                    {applications.map(app => (
                        <option key={app._id} value={app._id}>
                            {app.company} — {app.role}
                        </option>
                    ))}
                </select>
            </div>

            {/* COMPARISON CONTROLS */}

            {analyses.length >= 2 && (
                <div className="analytics-panel compare-panel">
                    <h3>Compare Two Revisions</h3>
                    <div className="compare-controls">
                        <label>
                            Earlier (Baseline)
                            <select
                                value={baselineId}
                                onChange={e => onBaselineChange(e.target.value)}
                            >
                                <option value="">Select baseline...</option>
                                {analyses.map(item => (
                                    <option key={item._id} value={item._id}>
                                        {item.applicationSnapshot?.company} —{" "}
                                        {item.resumeLabel} (
                                        {formatDate(item.createdAt)})
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Later (Revised)
                            <select
                                value={revisedId}
                                onChange={e => onRevisedChange(e.target.value)}
                            >
                                <option value="">Select revised...</option>
                                {analyses.map(item => (
                                    <option key={item._id} value={item._id}>
                                        {item.applicationSnapshot?.company} —{" "}
                                        {item.resumeLabel} (
                                        {formatDate(item.createdAt)})
                                    </option>
                                ))}
                            </select>
                        </label>

                        <button
                            type="button"
                            onClick={onCompare}
                            disabled={
                                !baselineId ||
                                !revisedId ||
                                baselineId === revisedId ||
                                comparing ||
                                busy
                            }
                        >
                            {comparing ? "Comparing..." : "Compare Revisions"}
                        </button>
                    </div>

                    {comparison && (
                        <div className="comparison-summary">
                            <div className="comparison-deltas">
                                <div className="delta-box">
                                    <span>Skill Match Change</span>
                                    <strong
                                        className={
                                            comparison.skillMatchDelta > 0
                                                ? "delta-positive"
                                                : comparison.skillMatchDelta < 0
                                                ? "delta-negative"
                                                : ""
                                        }
                                    >
                                        {formatDelta(
                                            comparison.skillMatchDelta
                                        )}
                                    </strong>
                                </div>

                                <div className="delta-box">
                                    <span>Document Similarity Change</span>
                                    <strong
                                        className={
                                            comparison.documentSimilarityDelta >
                                            0
                                                ? "delta-positive"
                                                : comparison.documentSimilarityDelta <
                                                  0
                                                ? "delta-negative"
                                                : ""
                                        }
                                    >
                                        {formatDelta(
                                            comparison.documentSimilarityDelta
                                        )}
                                    </strong>
                                </div>
                            </div>

                            <div className="comparison-skills">
                                <div>
                                    <strong>
                                        Skills Gained (
                                        {comparison.skillsGained.length})
                                    </strong>
                                    {comparison.skillsGained.length === 0 ? (
                                        <p className="muted-text">None</p>
                                    ) : (
                                        <div className="skill-chips">
                                            {comparison.skillsGained.map(
                                                skill => (
                                                    <span
                                                        key={skill}
                                                        className="skill-chip matched"
                                                    >
                                                        + Gained: {skill}
                                                    </span>
                                                )
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <strong>
                                        Skills Lost (
                                        {comparison.skillsLost.length})
                                    </strong>
                                    {comparison.skillsLost.length === 0 ? (
                                        <p className="muted-text">None</p>
                                    ) : (
                                        <div className="skill-chips">
                                            {comparison.skillsLost.map(
                                                skill => (
                                                    <span
                                                        key={skill}
                                                        className="skill-chip missing"
                                                    >
                                                        - Lost: {skill}
                                                    </span>
                                                )
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* HISTORY LIST */}

            {loadingHistory ? (
                <p>Loading saved analyses...</p>
            ) : analyses.length === 0 ? (
                <div className="empty-state">
                    <h3>No saved analyses yet</h3>
                    <p>
                        Select an internship application, run an analysis, and
                        save it to track how your resume revisions improve over
                        time.
                    </p>
                </div>
            ) : (
                <div className="history-grid">
                    {analyses.map(item => (
                        <div
                            key={item._id}
                            className={`analytics-panel history-card ${
                                selectedAnalysisId === item._id
                                    ? "selected-history"
                                    : ""
                            }`}
                        >
                            <div className="history-card-top">
                                <div>
                                    <strong>
                                        {item.applicationSnapshot?.company} —{" "}
                                        {item.applicationSnapshot?.role}
                                    </strong>
                                    <p className="muted-text">
                                        {item.resumeLabel} ({item.sourceType}) •{" "}
                                        {formatDate(item.createdAt)}
                                    </p>
                                </div>
                                <span className="privacy-pill">
                                    {item.resumeTextSaved
                                        ? "Text saved"
                                        : "Text not stored"}
                                </span>
                            </div>

                            <div className="history-scores">
                                <span>
                                    Skill Match:{" "}
                                    <strong>
                                        {item.skillMatchScore === null
                                            ? "Not available"
                                            : `${item.skillMatchScore}%`}
                                    </strong>
                                </span>
                                <span>
                                    Doc Similarity:{" "}
                                    <strong>
                                        {item.documentSimilarityScore}%
                                    </strong>
                                </span>
                            </div>

                            <div className="card-actions">
                                <button
                                    type="button"
                                    onClick={() => onSelectAnalysis(item._id)}
                                    disabled={busy}
                                >
                                    View
                                </button>
                                <button
                                    type="button"
                                    className="delete-button"
                                    onClick={() => onDeleteAnalysis(item._id)}
                                    disabled={busy}
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}

export default AnalysisHistory;
