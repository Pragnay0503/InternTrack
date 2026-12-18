import { useState } from "react";
import { formatDate } from "../utils/dateUtils";
import ScoreBreakdown from "./ScoreBreakdown";

function getTierBadge(evaluationTier) {
    if (evaluationTier === "fully_evaluated") {
        return { label: "Fully Evaluated", cls: "tier-full" };
    }
    if (evaluationTier === "partially_evaluated") {
        return { label: "Partially Evaluated", cls: "tier-partial" };
    }
    return { label: "Insufficient Data", cls: "tier-insufficient" };
}

function RankedOpportunityCard({
    opportunity,
    isCompared,
    compareLimitReached,
    busy,
    onToggleCompare,
    onPriorityChange,
    onEditApplication,
    onAnalyzeResume,
    onViewMissingSkills,
    onOpenJobAnalyzer
}) {
    const [expanded, setExpanded] = useState(false);

    const tierBadge = getTierBadge(opportunity.evaluationTier);
    const hasValidLink =
        opportunity.applicationLink &&
        /^https?:\/\//i.test(opportunity.applicationLink);

    return (
        <article
            className={`analytics-panel ranked-card ${
                opportunity.evaluationTier === "insufficient_data"
                    ? "ranked-card-insufficient"
                    : opportunity.overallScore >= 75
                    ? "ranked-card-strong"
                    : ""
            }`}
        >
            {/* HEADER */}
            <div className="ranked-card-top">
                <div className="ranked-title-group">
                    <div className="rank-badge-box">
                        {opportunity.weightedRank !== null ? (
                            <>
                                <span className="rank-number">
                                    #{opportunity.weightedRank}
                                </span>
                                <small>Rank</small>
                            </>
                        ) : (
                            <span className="rank-na">N/A</span>
                        )}
                    </div>

                    <div>
                        <div className="ranked-company-row">
                            <h3>{opportunity.company}</h3>
                            <span
                                className={
                                    "status-tag " +
                                    opportunity.status.toLowerCase()
                                }
                            >
                                {opportunity.status}
                            </span>
                            <span className={`completeness-badge ${tierBadge.cls}`}>
                                {tierBadge.label} ({opportunity.dataCompleteness}
                                % Data)
                            </span>
                        </div>
                        <p className="ranked-role-title">{opportunity.role}</p>
                        <div className="gap-meta-line">
                            <span className="category-pill">
                                Platform: {opportunity.platform}
                            </span>
                            <span className="category-pill">
                                Mode: {opportunity.workMode}
                            </span>
                            <span className="category-pill">
                                Location: {opportunity.location}
                            </span>
                            <span className="category-pill">
                                Applied:{" "}
                                {formatDate(opportunity.appliedDate) ||
                                    "Not specified"}
                            </span>
                            {opportunity.deadline && (
                                <span
                                    className={`category-pill ${
                                        opportunity.deadlineDaysRemaining !==
                                            null &&
                                        opportunity.deadlineDaysRemaining <= 7
                                            ? "deadline-urgent-pill"
                                            : ""
                                    }`}
                                >
                                    Deadline: {formatDate(opportunity.deadline)}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="ranked-score-cluster">
                    <div className="overall-score-box">
                        <span className="score-label">Overall Score</span>
                        <strong className="overall-score-value">
                            {opportunity.overallScore === null
                                ? "Insufficient Data"
                                : `${opportunity.overallScore}%`}
                        </strong>
                    </div>

                    <div className="completeness-bar-wrap">
                        <div className="chart-label">
                            <span>Data Completeness</span>
                            <strong>{opportunity.dataCompleteness}%</strong>
                        </div>
                        <div className="chart-track">
                            <div
                                className={`chart-fill ${
                                    opportunity.dataCompleteness >= 85
                                        ? "demand-fill-matched"
                                        : opportunity.dataCompleteness >= 35
                                        ? "demand-fill-optional"
                                        : "demand-fill-missing"
                                }`}
                                style={{
                                    width: `${opportunity.dataCompleteness}%`
                                }}
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* CORE FACTOR SUMMARY ROW */}
            <div className="ranked-metrics-strip">
                <div className="mini-metric">
                    <span className="muted-text">Required Skills</span>
                    <strong>
                        {opportunity.requiredSkillCoverage === null
                            ? "Unavailable"
                            : `${opportunity.requiredSkillCoverage}%`}
                    </strong>
                </div>
                <div className="mini-metric">
                    <span className="muted-text">Preferred Skills</span>
                    <strong>
                        {opportunity.preferredSkillCoverage === null
                            ? "Unavailable"
                            : `${opportunity.preferredSkillCoverage}%`}
                    </strong>
                </div>
                <div className="mini-metric">
                    <span className="muted-text">Monthly Stipend</span>
                    <strong>
                        {opportunity.stipend.displayText}
                        {opportunity.stipend.belowMinimum && (
                            <span className="missing-badge below-min-badge">
                                Below Min
                            </span>
                        )}
                    </strong>
                </div>
                <div className="mini-metric">
                    <span className="muted-text">Role Relevance</span>
                    <strong>
                        {opportunity.roleRelevance.score === null
                            ? "Unavailable"
                            : `${opportunity.roleRelevance.score}% (${opportunity.roleRelevance.tierLabel})`}
                    </strong>
                </div>
                <div className="mini-metric">
                    <span className="muted-text">Work Mode / Location</span>
                    <strong>
                        {opportunity.workModeDetail.score === null
                            ? "N/A"
                            : `${opportunity.workModeDetail.score}%`}{" "}
                        /{" "}
                        {opportunity.locationDetail.score === null
                            ? "N/A"
                            : `${opportunity.locationDetail.score}%`}
                    </strong>
                </div>
                {opportunity.resumeReference && (
                    <div
                        className="mini-metric"
                        title="Saved Resume Compatibility Analysis for reference only (never substitutes for Personal Skill Profile required score)"
                    >
                        <span className="muted-text">
                            Resume Match (Ref Only)
                        </span>
                        <strong>
                            {opportunity.resumeReference.skillMatchScore === null
                                ? "N/A"
                                : `${opportunity.resumeReference.skillMatchScore}%`}{" "}
                            • Sim{" "}
                            {
                                opportunity.resumeReference
                                    .documentSimilarityScore
                            }
                            %
                        </strong>
                    </div>
                )}
            </div>

            {/* MATCHING & MISSING SKILLS */}
            <div className="ranked-skills-summary">
                {opportunity.matchingRequiredSkills.length > 0 && (
                    <div className="ranked-skill-row">
                        <span className="skill-group-tag">Matching:</span>
                        <div className="skill-chips">
                            {opportunity.matchingRequiredSkills.map(skill => (
                                <span
                                    key={`match-${skill}`}
                                    className="skill-chip matched"
                                >
                                    ✓ {skill}
                                </span>
                            ))}
                        </div>
                    </div>
                )}

                {opportunity.missingRequiredSkills.length > 0 && (
                    <div className="ranked-skill-row">
                        <span className="skill-group-tag">
                            Missing Required:
                        </span>
                        <div className="skill-chips">
                            {opportunity.missingRequiredSkills.map(skill => (
                                <span
                                    key={`miss-req-${skill}`}
                                    className="skill-chip missing"
                                >
                                    ! {skill}
                                </span>
                            ))}
                        </div>
                    </div>
                )}

                {opportunity.missingPreferredSkills.length > 0 && (
                    <div className="ranked-skill-row">
                        <span className="skill-group-tag">
                            Missing Preferred:
                        </span>
                        <div className="skill-chips">
                            {opportunity.missingPreferredSkills.map(skill => (
                                <span
                                    key={`miss-pref-${skill}`}
                                    className="skill-chip extra"
                                >
                                    {skill}
                                </span>
                            ))}
                        </div>
                    </div>
                )}

                {opportunity.inferredSkills.length > 0 && (
                    <div className="ranked-skill-row">
                        <span className="skill-group-tag">
                            Inferred (Info Only):
                        </span>
                        <div className="skill-chips">
                            {opportunity.inferredSkills.map(skill => (
                                <span
                                    key={`inf-${skill}`}
                                    className="skill-chip inferred-muted"
                                    title="Inferred from responsibilities/role description — excluded from mandatory compatibility unless promoted in Job Description Analyzer"
                                >
                                    {skill}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* EXPLANATION & RECOMMENDATIONS */}
            <div className="ranked-explanation-box">
                <p className="muted-text">
                    <strong>Ranking Explanation:</strong>{" "}
                    {opportunity.rankingExplanation}
                </p>

                {opportunity.recommendations.length > 0 && (
                    <ul className="ranked-rec-list">
                        {opportunity.recommendations.map((rec, idx) => (
                            <li
                                key={`${rec.type}-${idx}`}
                                className={`rec-item-text rec-${rec.priority}`}
                            >
                                {rec.text}
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {/* EXPANDED FACTOR BREAKDOWN */}
            {expanded && (
                <ScoreBreakdown
                    factorBreakdown={opportunity.factorBreakdown}
                    overallScore={opportunity.overallScore}
                    weightedNumerator={opportunity.weightedNumerator}
                    availableWeight={opportunity.availableWeight}
                    dataCompleteness={opportunity.dataCompleteness}
                    rankingExplanation={opportunity.rankingExplanation}
                />
            )}

            {/* ACTION BAR */}
            <div className="ranked-actions-bar">
                <div className="ranked-action-left">
                    <label className="priority-app-chip">
                        <input
                            type="checkbox"
                            checked={isCompared}
                            disabled={
                                busy || (!isCompared && compareLimitReached)
                            }
                            onChange={() =>
                                onToggleCompare(opportunity.applicationId)
                            }
                        />
                        <span>Compare</span>
                    </label>

                    <label className="inline-priority-select">
                        <span>Priority:</span>
                        <select
                            aria-label={`Priority for ${opportunity.company}`}
                            value={opportunity.priority}
                            disabled={busy}
                            onChange={e =>
                                onPriorityChange(
                                    opportunity.applicationId,
                                    e.target.value
                                )
                            }
                        >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                        </select>
                    </label>
                </div>

                <div className="ranked-action-buttons">
                    <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setExpanded(prev => !prev)}
                    >
                        {expanded
                            ? "Hide Factor Breakdown"
                            : "Expand Factor Breakdown"}
                    </button>

                    <button
                        type="button"
                        className="secondary-button"
                        disabled={busy}
                        onClick={() =>
                            onEditApplication(opportunity.applicationId)
                        }
                    >
                        Edit Internship
                    </button>

                    {hasValidLink && (
                        <a
                            href={opportunity.applicationLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="action-link-btn"
                        >
                            Open Posting
                        </a>
                    )}

                    <button
                        type="button"
                        className="secondary-button"
                        disabled={busy}
                        onClick={() =>
                            onAnalyzeResume(opportunity.applicationId)
                        }
                    >
                        Analyze Resume
                    </button>

                    <button
                        type="button"
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => onViewMissingSkills(opportunity)}
                    >
                        View Missing Skills
                    </button>

                    {!opportunity.hasStructuredDetails && (
                        <button
                            type="button"
                            className="secondary-button"
                            disabled={busy}
                            onClick={() =>
                                onOpenJobAnalyzer(opportunity.applicationId)
                            }
                        >
                            Extract JD Details
                        </button>
                    )}
                </div>
            </div>
        </article>
    );
}

export default RankedOpportunityCard;
