import { formatDate } from "../utils/dateUtils";

function OpportunityComparison({
    selectedOpportunities = [],
    onRemoveCompare,
    onClearCompare
}) {
    if (selectedOpportunities.length === 0) {
        return (
            <div className="empty-state">
                <h3>No internships selected for comparison</h3>
                <p>
                    Tick the <strong>Compare</strong> checkbox on up to three
                    ranked opportunity cards to view their compatibility scores,
                    stipends, work modes, skills, and deadlines side by side.
                </p>
            </div>
        );
    }

    return (
        <section
            className="analytics-panel comparison-section-panel"
            aria-label="Side-by-side opportunity comparison"
        >
            <div className="skill-panel-head">
                <div>
                    <h3>
                        Side-by-Side Comparison ({selectedOpportunities.length}
                        /3)
                    </h3>
                    <p className="muted-text">
                        Comparing your selected internship applications across
                        compatibility factors, compensation, skills, and
                        timelines.
                    </p>
                </div>
                <button
                    type="button"
                    className="secondary-button"
                    onClick={onClearCompare}
                >
                    Clear Selection
                </button>
            </div>

            <div className="opp-compare-table-wrap">
                <table className="opp-compare-table">
                    <thead>
                        <tr>
                            <th>Attribute</th>
                            {selectedOpportunities.map(item => (
                                <th key={item.applicationId}>
                                    <div className="compare-col-head">
                                        <div>
                                            <strong>{item.company}</strong>
                                            <small className="muted-text display-block">
                                                {item.role}
                                            </small>
                                        </div>
                                        <button
                                            type="button"
                                            className="tag-remove-btn"
                                            aria-label={`Remove ${item.company} from comparison`}
                                            onClick={() =>
                                                onRemoveCompare(
                                                    item.applicationId
                                                )
                                            }
                                        >
                                            ×
                                        </button>
                                    </div>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>Weighted Rank</td>
                            {selectedOpportunities.map(item => (
                                <td key={item.applicationId}>
                                    <strong>
                                        {item.weightedRank !== null
                                            ? `#${item.weightedRank}`
                                            : "Insufficient Data"}
                                    </strong>
                                </td>
                            ))}
                        </tr>
                        <tr>
                            <td>Overall Compatibility</td>
                            {selectedOpportunities.map(item => (
                                <td key={item.applicationId}>
                                    <strong>
                                        {item.overallScore === null
                                            ? "Insufficient Data"
                                            : `${item.overallScore}%`}
                                    </strong>
                                </td>
                            ))}
                        </tr>
                        <tr>
                            <td>Data Completeness</td>
                            {selectedOpportunities.map(item => (
                                <td key={item.applicationId}>
                                    {item.dataCompleteness}%
                                </td>
                            ))}
                        </tr>
                        <tr>
                            <td>Required Skill Coverage</td>
                            {selectedOpportunities.map(item => (
                                <td key={item.applicationId}>
                                    {item.requiredSkillCoverage === null
                                        ? "Unavailable"
                                        : `${item.requiredSkillCoverage}%`}
                                </td>
                            ))}
                        </tr>
                        <tr>
                            <td>Preferred Skill Coverage</td>
                            {selectedOpportunities.map(item => (
                                <td key={item.applicationId}>
                                    {item.preferredSkillCoverage === null
                                        ? "Unavailable"
                                        : `${item.preferredSkillCoverage}%`}
                                </td>
                            ))}
                        </tr>
                        <tr>
                            <td>Monthly Stipend</td>
                            {selectedOpportunities.map(item => (
                                <td key={item.applicationId}>
                                    {item.stipend.displayText}
                                    {item.stipend.belowMinimum && (
                                        <span className="missing-badge below-min-badge">
                                            Below Min
                                        </span>
                                    )}
                                </td>
                            ))}
                        </tr>
                        <tr>
                            <td>Role Relevance</td>
                            {selectedOpportunities.map(item => (
                                <td key={item.applicationId}>
                                    {item.roleRelevance.score === null
                                        ? "Unavailable"
                                        : `${item.roleRelevance.score}% (${item.roleRelevance.tierLabel})`}
                                </td>
                            ))}
                        </tr>
                        <tr>
                            <td>Work Mode / Location</td>
                            {selectedOpportunities.map(item => (
                                <td key={item.applicationId}>
                                    {item.workMode} • {item.location}
                                </td>
                            ))}
                        </tr>
                        <tr>
                            <td>Status / Priority</td>
                            {selectedOpportunities.map(item => (
                                <td key={item.applicationId}>
                                    {item.status} • {item.priority}
                                </td>
                            ))}
                        </tr>
                        <tr>
                            <td>Deadline</td>
                            {selectedOpportunities.map(item => (
                                <td key={item.applicationId}>
                                    {formatDate(item.deadline) ||
                                        "Not specified"}
                                </td>
                            ))}
                        </tr>
                        <tr>
                            <td>Matching Skills</td>
                            {selectedOpportunities.map(item => (
                                <td key={item.applicationId}>
                                    {item.matchingRequiredSkills.length > 0
                                        ? item.matchingRequiredSkills.join(", ")
                                        : "None"}
                                </td>
                            ))}
                        </tr>
                        <tr>
                            <td>Missing Required Skills</td>
                            {selectedOpportunities.map(item => (
                                <td key={item.applicationId}>
                                    {item.missingRequiredSkills.length > 0
                                        ? item.missingRequiredSkills.join(", ")
                                        : "None"}
                                </td>
                            ))}
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
    );
}

export default OpportunityComparison;
