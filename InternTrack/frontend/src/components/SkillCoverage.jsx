function formatCoverageValue(score, denominator) {
    if (!denominator || score === null || score === undefined) {
        return "Unavailable";
    }
    return `${score}%`;
}

function SkillCoverage({ summary, excludedApplications = [] }) {
    if (!summary) return null;

    const {
        totalApplications = 0,
        filteredApplicationsCount = 0,
        internshipsAnalyzed = 0,
        excludedInternshipsCount = 0,
        uniqueRequiredCount = 0,
        matchingRequiredCount = 0,
        missingRequiredCount = 0,
        uniquePreferredCount = 0,
        matchingPreferredCount = 0,
        requiredSkillCoverage = null,
        preferredSkillCoverage = null,
        inferredSkillCoverage = null,
        uniqueInferredCount = 0,
        isFilteredSubset = false,
        activeFilterSummary = "",
        marketScopeDisclaimer = ""
    } = summary;

    return (
        <section className="skill-coverage-section" aria-label="Skill coverage summary">
            <div className="skill-kpi-grid">
                <div
                    className="stat-card"
                    title="Saved applications matching current filters with a usable job description or reviewed skill classification"
                >
                    <p>Internships Analyzed</p>
                    <h2>
                        {internshipsAnalyzed}
                        <span className="kpi-sub">
                            {" "}
                            / {filteredApplicationsCount}
                        </span>
                    </h2>
                    <small className="muted-text">
                        {excludedInternshipsCount} excluded (insufficient data)
                    </small>
                </div>

                <div
                    className="stat-card"
                    title="Distinct normalized technical skills listed under explicit requirements across analyzed internships"
                >
                    <p>Unique Required Skills</p>
                    <h2>{uniqueRequiredCount}</h2>
                    <small className="muted-text">
                        Informational inferred: {uniqueInferredCount}
                    </small>
                </div>

                <div
                    className="stat-card"
                    title="Explicitly required skills confirmed in your Personal Skill Profile"
                >
                    <p>Matching Required Skills</p>
                    <h2>{matchingRequiredCount}</h2>
                    <small className="muted-text">
                        Confirmed in your skill profile
                    </small>
                </div>

                <div
                    className="stat-card"
                    title="Explicitly required skills not yet present in your Personal Skill Profile"
                >
                    <p>Missing Required Skills</p>
                    <h2>{missingRequiredCount}</h2>
                    <small className="muted-text">
                        Prioritized in Learning Roadmap
                    </small>
                </div>

                <div
                    className="stat-card"
                    title="Formula: Matching required skills / Total unique explicitly required skills × 100. Inferred skills are excluded unless promoted."
                >
                    <p>Required Skill Coverage</p>
                    <h2>
                        {formatCoverageValue(
                            requiredSkillCoverage,
                            uniqueRequiredCount
                        )}
                    </h2>
                    <small className="muted-text">
                        {uniqueRequiredCount > 0
                            ? `${matchingRequiredCount} of ${uniqueRequiredCount} required skills`
                            : "No explicit required skills found"}
                    </small>
                </div>

                <div
                    className="stat-card"
                    title="Formula: Matching preferred skills / Total unique preferred skills × 100."
                >
                    <p>Preferred Skill Coverage</p>
                    <h2>
                        {formatCoverageValue(
                            preferredSkillCoverage,
                            uniquePreferredCount
                        )}
                    </h2>
                    <small className="muted-text">
                        {uniquePreferredCount > 0
                            ? `${matchingPreferredCount} of ${uniquePreferredCount} preferred skills`
                            : "No preferred skills found"}
                    </small>
                </div>
            </div>

            <div className="skill-scope-bar">
                <div className="skill-scope-tags">
                    <span
                        className={`scope-badge ${
                            isFilteredSubset ? "filtered" : "all"
                        }`}
                    >
                        {isFilteredSubset ? "Filtered Subset" : "All Saved Internships"}
                    </span>
                    <span>
                        {activeFilterSummary} (Sample: {internshipsAnalyzed} of{" "}
                        {totalApplications} total saved internships)
                    </span>
                    {uniqueInferredCount > 0 && (
                        <span className="muted-text">
                            • Inferred skill overlap (informational only):{" "}
                            {inferredSkillCoverage === null
                                ? "Unavailable"
                                : `${inferredSkillCoverage}%`}
                        </span>
                    )}
                </div>

                {excludedApplications.length > 0 && (
                    <details className="excluded-apps-details">
                        <summary>
                            View {excludedApplications.length} excluded
                            application
                            {excludedApplications.length === 1 ? "" : "s"}
                        </summary>
                        <ul>
                            {excludedApplications.map(app => (
                                <li key={app._id || `${app.company}-${app.role}`}>
                                    <strong>{app.company}</strong> — {app.role}:{" "}
                                    <span className="muted-text">
                                        {app.reason}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </details>
                )}

                <p className="estimate-disclaimer">{marketScopeDisclaimer}</p>
            </div>
        </section>
    );
}

export default SkillCoverage;
