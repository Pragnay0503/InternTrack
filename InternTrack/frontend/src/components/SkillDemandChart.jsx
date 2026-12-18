import { useState } from "react";

function SkillDemandChart({
    demandBySkill = [],
    demandByRole = [],
    internshipsAnalyzed = 0
}) {
    const [metricMode, setMetricMode] = useState("required");

    const sortedSkills = [...demandBySkill].sort((a, b) => {
        if (metricMode === "overall") {
            return (
                b.overallCount - a.overallCount ||
                b.requiredCount - a.requiredCount ||
                a.name.localeCompare(b.name)
            );
        }
        return (
            b.requiredCount - a.requiredCount ||
            b.preferredCount - a.preferredCount ||
            b.overallCount - a.overallCount ||
            a.name.localeCompare(b.name)
        );
    });

    const displayedSkills = sortedSkills.slice(0, 15);

    return (
        <div className="skill-charts-stack">
            <section className="analytics-panel">
                <div className="skill-panel-head">
                    <div>
                        <h3>Most Demanded Skills</h3>
                        <p className="muted-text">
                            Based on {internshipsAnalyzed} analyzed internship
                            {internshipsAnalyzed === 1 ? "" : "s"}. Formula:
                            internships listing the skill / analyzed internships
                            × 100.
                        </p>
                    </div>

                    <div className="mode-toggle" role="group" aria-label="Demand chart metric">
                        <button
                            type="button"
                            className={
                                metricMode === "required"
                                    ? "mode-btn active"
                                    : "mode-btn"
                            }
                            onClick={() => setMetricMode("required")}
                        >
                            Required Demand %
                        </button>
                        <button
                            type="button"
                            className={
                                metricMode === "overall"
                                    ? "mode-btn active"
                                    : "mode-btn"
                            }
                            onClick={() => setMetricMode("overall")}
                        >
                            Overall Demand %
                        </button>
                    </div>
                </div>

                {displayedSkills.length === 0 ? (
                    <div className="empty-state compact-empty">
                        <p>
                            No skills match the current filter selection or
                            analyzed applications yet. Add job descriptions or
                            adjust filters above.
                        </p>
                    </div>
                ) : (
                    <div className="demand-bars-list">
                        {displayedSkills.map(skill => {
                            const pct =
                                metricMode === "overall"
                                    ? skill.overallDemandPercent
                                    : skill.requiredDemandPercent;
                            const count =
                                metricMode === "overall"
                                    ? skill.overallCount
                                    : skill.requiredCount;
                            const safePct = pct ?? 0;

                            return (
                                <div key={skill.name} className="demand-bar-row">
                                    <div className="demand-bar-header">
                                        <div className="demand-skill-meta">
                                            <strong>{skill.name}</strong>
                                            <span
                                                className={`tier-pill tier-${skill.primaryRequirementTier.toLowerCase()}`}
                                            >
                                                {skill.primaryRequirementTier}
                                            </span>
                                            <span className="category-pill">
                                                {skill.category}
                                            </span>
                                            <span
                                                className={`match-pill ${
                                                    skill.matched
                                                        ? "matched"
                                                        : "missing"
                                                }`}
                                            >
                                                {skill.matched
                                                    ? `In Profile${
                                                          skill.userProficiency &&
                                                          skill.userProficiency !==
                                                              "Not specified"
                                                              ? ` (${skill.userProficiency})`
                                                              : ""
                                                      }`
                                                    : "Missing"}
                                            </span>
                                        </div>

                                        <div className="demand-bar-numbers">
                                            <strong>
                                                {pct === null ? "N/A" : `${pct}%`}
                                            </strong>
                                            <span className="muted-text">
                                                ({count} / {internshipsAnalyzed}
                                                )
                                            </span>
                                        </div>
                                    </div>

                                    <div className="chart-track">
                                        <div
                                            className={`chart-fill ${
                                                skill.matched
                                                    ? "demand-fill-matched"
                                                    : skill.requiredCount > 0
                                                    ? "demand-fill-missing"
                                                    : "demand-fill-optional"
                                            }`}
                                            style={{ width: `${safePct}%` }}
                                        />
                                    </div>

                                    <div className="demand-tier-breakdown muted-text">
                                        Required: {skill.requiredCount} (
                                        {skill.requiredDemandPercent ?? 0}%) •
                                        Preferred: {skill.preferredCount} (
                                        {skill.preferredDemandPercent ?? 0}%) •
                                        Inferred: {skill.inferredCount} (
                                        {skill.inferredDemandPercent ?? 0}%) •
                                        Overall: {skill.overallCount} (
                                        {skill.overallDemandPercent ?? 0}%)
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* SKILL DEMAND BY ROLE */}
            <section className="analytics-panel">
                <h3>Skill Demand by Role</h3>
                <p className="muted-text">
                    Most frequently required skills grouped by internship roles
                    represented in your saved applications.
                </p>

                {demandByRole.length === 0 ? (
                    <p className="muted-text">
                        No analyzed internship roles available for the current
                        filters.
                    </p>
                ) : (
                    <div className="role-demand-grid">
                        {demandByRole.map(roleGroup => (
                            <div key={roleGroup.role} className="role-demand-card">
                                <div className="role-card-head">
                                    <div>
                                        <h4>{roleGroup.role}</h4>
                                        <small className="muted-text">
                                            {roleGroup.analyzedApplications}{" "}
                                            analyzed posting
                                            {roleGroup.analyzedApplications ===
                                            1
                                                ? ""
                                                : "s"}
                                        </small>
                                    </div>
                                    <span className="privacy-pill">
                                        Required Coverage:{" "}
                                        {roleGroup.requiredSkillCoverage ===
                                        null
                                            ? "Unavailable"
                                            : `${roleGroup.requiredSkillCoverage}%`}
                                    </span>
                                </div>

                                <div className="role-skill-group">
                                    <p className="role-group-label">
                                        Top Required Skills (
                                        {roleGroup.uniqueRequiredCount})
                                    </p>
                                    {roleGroup.topRequiredSkills.length ===
                                    0 ? (
                                        <span className="muted-text">
                                            None explicitly required.
                                        </span>
                                    ) : (
                                        <div className="skill-chips">
                                            {roleGroup.topRequiredSkills
                                                .slice(0, 8)
                                                .map(item => (
                                                    <span
                                                        key={item.name}
                                                        className={`skill-chip ${
                                                            item.matched
                                                                ? "matched"
                                                                : "missing"
                                                        }`}
                                                    >
                                                        {item.name} (
                                                        {item.demandPercent}%)
                                                    </span>
                                                ))}
                                        </div>
                                    )}
                                </div>

                                {roleGroup.topPreferredSkills.length > 0 && (
                                    <div className="role-skill-group">
                                        <p className="role-group-label">
                                            Preferred Skills
                                        </p>
                                        <div className="skill-chips">
                                            {roleGroup.topPreferredSkills
                                                .slice(0, 5)
                                                .map(item => (
                                                    <span
                                                        key={item.name}
                                                        className={`skill-chip ${
                                                            item.matched
                                                                ? "matched"
                                                                : "extra"
                                                        }`}
                                                    >
                                                        {item.name} (
                                                        {item.demandPercent}%)
                                                    </span>
                                                ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

export default SkillDemandChart;
