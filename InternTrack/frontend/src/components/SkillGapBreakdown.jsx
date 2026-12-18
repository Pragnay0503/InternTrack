function renderSourceLabel(sources = []) {
    if (
        sources.includes("reviewed_structured_details") &&
        sources.includes("job_description_nlp")
    ) {
        return "Reviewed Details + JD Text";
    }
    if (sources.includes("reviewed_structured_details")) {
        return "Reviewed Structured Details";
    }
    return "JD Text Extraction";
}

function SkillGapBreakdown({ gaps, softSkills, categoryBreakdown = [] }) {
    const missingRequired = gaps?.missingRequired || [];
    const matchingRequired = gaps?.matchingRequired || [];
    const missingPreferred = gaps?.missingPreferred || [];
    const matchingPreferred = gaps?.matchingPreferred || [];
    const inferredInformational = gaps?.inferredInformational || [];

    return (
        <div className="gap-breakdown-stack">
            <div className="analytics-grid">
                {/* MISSING REQUIRED SKILLS */}
                <section className="analytics-panel gap-card-required">
                    <h3>
                        Missing Explicitly Required Skills (
                        {missingRequired.length})
                    </h3>
                    <p className="muted-text">
                        These skills directly reduce your mandatory Required Skill
                        Coverage and appear first in your Learning Roadmap.
                    </p>

                    {missingRequired.length === 0 ? (
                        <p className="muted-text">
                            No missing explicitly required skills in this view.
                        </p>
                    ) : (
                        <ul className="gap-detail-list">
                            {missingRequired.map(skill => (
                                <li key={skill.name} className="gap-detail-item">
                                    <div>
                                        <strong>{skill.name}</strong>
                                        <div className="gap-meta-line">
                                            <span className="category-pill">
                                                {skill.category}
                                            </span>
                                            <span className="source-pill">
                                                Source:{" "}
                                                {renderSourceLabel(
                                                    skill.classificationSources
                                                )}
                                            </span>
                                        </div>
                                        <small className="muted-text">
                                            Roles: {skill.roles.join(", ")}
                                        </small>
                                    </div>
                                    <span className="skill-chip missing">
                                        Required in {skill.requiredCount} (
                                        {skill.requiredDemandPercent ?? 0}%)
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                {/* MISSING PREFERRED SKILLS */}
                <section className="analytics-panel gap-card-preferred">
                    <h3>Missing Preferred Skills ({missingPreferred.length})</h3>
                    <p className="muted-text">
                        Good-to-have skills tracked separately from mandatory
                        required coverage.
                    </p>

                    {missingPreferred.length === 0 ? (
                        <p className="muted-text">
                            No missing preferred skills in this view.
                        </p>
                    ) : (
                        <ul className="gap-detail-list">
                            {missingPreferred.map(skill => (
                                <li key={skill.name} className="gap-detail-item">
                                    <div>
                                        <strong>{skill.name}</strong>
                                        <div className="gap-meta-line">
                                            <span className="category-pill">
                                                {skill.category}
                                            </span>
                                            <span className="source-pill">
                                                Source:{" "}
                                                {renderSourceLabel(
                                                    skill.classificationSources
                                                )}
                                            </span>
                                        </div>
                                        <small className="muted-text">
                                            Roles: {skill.roles.join(", ")}
                                        </small>
                                    </div>
                                    <span className="skill-chip extra">
                                        Preferred in {skill.preferredCount} (
                                        {skill.preferredDemandPercent ?? 0}%)
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>

            {/* INFORMATIONAL INFERRED SKILLS */}
            <section className="analytics-panel">
                <h3>
                    Informational Inferred Skills ({inferredInformational.length})
                </h3>
                <p className="muted-text">
                    Extracted from responsibility bullets or role prose. These do
                    <strong> not </strong> reduce mandatory skill coverage
                    unless manually promoted to Required in the Job Description
                    Analyzer.
                </p>

                {inferredInformational.length === 0 ? (
                    <p className="muted-text">
                        No informational inferred skills found in this view.
                    </p>
                ) : (
                    <div className="skill-chips">
                        {inferredInformational.map(skill => (
                            <span
                                key={skill.name}
                                className={`skill-chip ${
                                    skill.matched
                                        ? "matched"
                                        : "inferred-muted"
                                }`}
                                title={`Category: ${skill.category} • Source: ${renderSourceLabel(
                                    skill.classificationSources
                                )}`}
                            >
                                {skill.matched ? "✓ Matched" : "Info"}:{" "}
                                {skill.name} ({skill.inferredCount} posting
                                {skill.inferredCount === 1 ? "" : "s"},{" "}
                                {skill.inferredDemandPercent ?? 0}%)
                            </span>
                        ))}
                    </div>
                )}
            </section>

            {/* MATCHED SKILLS & SOFT SKILLS ANALYSIS (KEPT SEPARATE) */}
            <div className="analytics-grid">
                <section className="analytics-panel">
                    <h3>
                        Confirmed Matched Technical Skills (
                        {matchingRequired.length + matchingPreferred.length})
                    </h3>
                    <p className="muted-text">
                        Required ({matchingRequired.length}) and preferred (
                        {matchingPreferred.length}) skills already verified in
                        your profile.
                    </p>
                    <div className="skill-chips">
                        {matchingRequired.map(skill => (
                            <span
                                key={`req-${skill.name}`}
                                className="skill-chip matched"
                            >
                                ✓ Required: {skill.name}
                            </span>
                        ))}
                        {matchingPreferred.map(skill => (
                            <span
                                key={`pref-${skill.name}`}
                                className="skill-chip matched"
                            >
                                ✓ Preferred: {skill.name}
                            </span>
                        ))}
                        {matchingRequired.length === 0 &&
                            matchingPreferred.length === 0 && (
                                <p className="muted-text">
                                    No matching required or preferred technical
                                    skills yet.
                                </p>
                            )}
                    </div>
                </section>

                <section className="analytics-panel">
                    <h3>
                        Soft & Professional Skills Analysis (Separate Track)
                    </h3>
                    <p className="muted-text">
                        Tracked independently from technical skill coverage. Soft
                        Skill Coverage:{" "}
                        <strong>
                            {softSkills?.coveragePercent === null ||
                            softSkills?.coveragePercent === undefined
                                ? "Unavailable"
                                : `${softSkills.coveragePercent}% (${softSkills.matchedCount}/${softSkills.totalUnique})`}
                        </strong>
                    </p>

                    {!softSkills?.skills || softSkills.skills.length === 0 ? (
                        <p className="muted-text">
                            No soft skills recorded across analyzed postings.
                        </p>
                    ) : (
                        <div className="skill-chips">
                            {softSkills.skills.map(item => (
                                <span
                                    key={item.name}
                                    className={`skill-chip ${
                                        item.matched
                                            ? "matched"
                                            : "jd-tag soft-skill"
                                    }`}
                                >
                                    {item.matched ? "✓" : "•"} {item.name} (
                                    {item.count}, {item.demandPercent ?? 0}%)
                                </span>
                            ))}
                        </div>
                    )}
                </section>
            </div>

            {/* CATEGORY BREAKDOWN */}
            {categoryBreakdown.length > 0 && (
                <section className="analytics-panel">
                    <h3>Category Coverage Breakdown</h3>
                    <div className="category-breakdown-grid">
                        {categoryBreakdown.map(cat => (
                            <div
                                key={cat.category}
                                className="category-stat-tile"
                            >
                                <div className="category-tile-head">
                                    <strong>{cat.category}</strong>
                                    <span className="privacy-pill">
                                        {cat.requiredCoveragePercent === null
                                            ? "N/A"
                                            : `${cat.requiredCoveragePercent}%`}
                                    </span>
                                </div>
                                <small className="muted-text">
                                    Req: {cat.requiredCount} (
                                    {cat.matchedRequiredCount} matched) •
                                    Pref: {cat.preferredCount} • Inf:{" "}
                                    {cat.inferredCount}
                                </small>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}

export default SkillGapBreakdown;
