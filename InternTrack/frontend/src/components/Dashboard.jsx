import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    OPPORTUNITY_RANKING_API,
    SKILL_INTELLIGENCE_API,
    apiRequest
} from "../api/client";
import {
    dayNumber,
    formatDate,
    getTodayDayNumber
} from "../utils/dateUtils";

const statuses = [
    "Applied",
    "Shortlisted",
    "Interview",
    "Selected",
    "Rejected"
];

const colors = {
    Applied: "#94a3b8",
    Shortlisted: "#3b82f6",
    Interview: "#f59e0b",
    Selected: "#16a34a",
    Rejected: "#ef4444"
};

// Calculate percentages safely
function percentage(value, total) {
    return total === 0
        ? 0
        : Math.round((value / total) * 100);
}

// Find the most recent application or follow-up date
function getLastActivity(application) {
    const dates = [
        dayNumber(application.appliedDate),
        dayNumber(application.lastFollowUp)
    ].filter(date => date !== null);

    return dates.length
        ? Math.max(...dates)
        : null;
}

function Dashboard({
    applications,
    onMarkFollowUp,
    busy
}) {
    const navigate = useNavigate();

    // Capture today's local calendar day once on mount so render stays pure
    const [today] = useState(getTodayDayNumber);
    const [skillSummary, setSkillSummary] = useState(null);
    const [topRanked, setTopRanked] = useState([]);

    const applicationsSignature = applications
        .map(
            a =>
                `${a._id}:${a.updatedAt || ""}:${a.status}:${a.priority}:${a.stipend}:${a.workMode}`
        )
        .join("|");

    useEffect(() => {
        let cancelled = false;

        Promise.allSettled([
            apiRequest(`${SKILL_INTELLIGENCE_API}/analytics`),
            apiRequest(`${OPPORTUNITY_RANKING_API}/rankings`)
        ]).then(([skillRes, rankRes]) => {
            if (cancelled) return;
            setSkillSummary(
                skillRes.status === "fulfilled"
                    ? skillRes.value?.skillGap?.summary || null
                    : null
            );
            setTopRanked(
                rankRes.status === "fulfilled"
                    ? (rankRes.value?.ranking?.evaluatedOpportunities || []).slice(
                          0,
                          3
                      )
                    : []
            );
        });

        return () => {
            cancelled = true;
        };
    }, [applicationsSignature]);

    // SUMMARY STATISTICS

    const total = applications.length;

    const pending = applications.filter(
        a => a.status === "Applied"
    ).length;

    const selected = applications.filter(
        a => a.status === "Selected"
    ).length;

    const responses = total - pending;

    const responseRate = percentage(
        responses,
        total
    );

    const selectionRate = percentage(
        selected,
        total
    );

    // APPLICATION STATUS DISTRIBUTION

    const statusData = statuses.map(status => ({
        name: status,

        count: applications.filter(
            a => a.status === status
        ).length
    }));

    // PLATFORM-WISE ANALYTICS

    const platforms = [...new Set(
        applications.map(a => a.platform || "Other")
    )];

    const platformData = platforms.map(platform => {

        const records = applications.filter(
            a => (a.platform || "Other") === platform
        );

        const replied = records.filter(
            a => a.status !== "Applied"
        ).length;

        return {
            name: platform,
            total: records.length,
            rate: percentage(
                replied,
                records.length
            )
        };

    }).sort((a, b) => b.rate - a.rate);

    // FOLLOW-UP RECOMMENDATIONS

    const followUps = applications.filter(a => {

        // Only applications awaiting responses
        if (a.status !== "Applied") {
            return false;
        }

        const lastActivity = getLastActivity(a);

        // Recommend a follow-up after 7 days
        return lastActivity !== null &&
            today - lastActivity >= 7;

    }).sort((a, b) =>
        getLastActivity(a) - getLastActivity(b)
    );

    // UPCOMING AND OVERDUE DEADLINES

    const deadlines = applications
        .filter(a => {

            const deadline = dayNumber(a.deadline);

            return deadline !== null &&
                a.status !== "Rejected" &&
                a.status !== "Selected" &&
                deadline - today <= 7;

        })
        .sort((a, b) =>
            dayNumber(a.deadline) -
            dayNumber(b.deadline)
        );

    // WEEKLY APPLICATION ACTIVITY

    const weeklyData = [3, 2, 1, 0].map(week => {

        const end = today - week * 7;
        const start = end - 6;

        const count = applications.filter(a => {

            const day = dayNumber(a.appliedDate);

            return day !== null &&
                day >= start &&
                day <= end;

        }).length;

        return {
            name: week === 0
                ? "Last 7 days"
                : `${week * 7}-${(week + 1) * 7 - 1} days ago`,

            count
        };
    });

    const maximumWeekly = Math.max(
        1,
        ...weeklyData.map(w => w.count)
    );

    return (

        <section className="dashboard">

            <h2>Application Analytics</h2>

            {/* SUMMARY CARDS */}

            <div className="stats-grid">

                <div className="stat-card">

                    <p>Total Applications</p>

                    <h2>{total}</h2>

                </div>

                <div className="stat-card">

                    <p>Awaiting Response</p>

                    <h2>{pending}</h2>

                </div>

                <div className="stat-card">

                    <p>Response Rate</p>

                    <h2>{responseRate}%</h2>

                </div>

                <div className="stat-card">

                    <p>Selection Rate</p>

                    <h2>{selectionRate}%</h2>

                </div>

                <div className="stat-card">

                    <p>Follow-ups Due</p>

                    <h2>{followUps.length}</h2>

                </div>

                <div className="stat-card">

                    <p>Deadlines Needing Attention</p>

                    <h2>{deadlines.length}</h2>

                </div>

            </div>

            <div className="analytics-grid">

                {/* APPLICATION STATUS CHART */}

                <div className="analytics-panel">

                    <h3>Application Status</h3>

                    {statusData.map(item => (

                        <div
                            key={item.name}
                            className="chart-row"
                        >

                            <div className="chart-label">

                                <span>{item.name}</span>

                                <strong>{item.count}</strong>

                            </div>

                            <div className="chart-track">

                                <div
                                    className="chart-fill"
                                    style={{
                                        width: `${percentage(
                                            item.count,
                                            total
                                        )}%`,

                                        background: colors[item.name]
                                    }}
                                />

                            </div>

                        </div>

                    ))}

                </div>

                {/* PLATFORM RESPONSE CHART */}

                <div className="analytics-panel">

                    <h3>Platform Response Rates</h3>

                    {platformData.length === 0 && (

                        <p>No platform data available.</p>

                    )}

                    {platformData.map(item => (

                        <div
                            key={item.name}
                            className="chart-row"
                        >

                            <div className="chart-label">

                                <span>
                                    {item.name} ({item.total})
                                </span>

                                <strong>{item.rate}%</strong>

                            </div>

                            <div className="chart-track">

                                <div
                                    className="chart-fill"
                                    style={{
                                        width: `${item.rate}%`
                                    }}
                                />

                            </div>

                        </div>

                    ))}

                    {platformData.length > 0 && (

                        <p style={{
                            fontSize: "12px",
                            color: "#64748b"
                        }}>
                            Rates are based on recorded
                            application statuses.
                            Small samples may not represent
                            long-term platform performance.
                        </p>

                    )}

                </div>

                {/* WEEKLY ACTIVITY CHART */}

                <div className="analytics-panel">

                    <h3>Weekly Application Activity</h3>

                    {weeklyData.map(item => (

                        <div
                            key={item.name}
                            className="chart-row"
                        >

                            <div className="chart-label">

                                <span>{item.name}</span>

                                <strong>{item.count}</strong>

                            </div>

                            <div className="chart-track">

                                <div
                                    className="chart-fill"
                                    style={{
                                        width: `${percentage(
                                            item.count,
                                            maximumWeekly
                                        )}%`
                                    }}
                                />

                            </div>

                        </div>

                    ))}

                </div>

                {/* FOLLOW-UP RECOMMENDATIONS */}

                <div className="analytics-panel">

                    <h3>Recommended Follow-ups</h3>

                    {followUps.length === 0 && (

                        <p>No follow-ups needed right now.</p>

                    )}

                    {followUps.map(a => (

                        <div
                            className="action-item"
                            key={a._id}
                        >

                            <strong>{a.company}</strong>

                            <p>{a.role}</p>

                            <p>
                                Platform: {a.platform || "Other"}
                            </p>

                            <p className="warning-text">

                                {today - getLastActivity(a)}
                                {" "}days since application
                                or last follow-up

                            </p>

                            <p>
                                Consider contacting the recruiter.
                            </p>

                            <button
                                disabled={busy}
                                onClick={() =>
                                    onMarkFollowUp(a._id)
                                }
                            >
                                Mark as Followed Up
                            </button>

                        </div>

                    ))}

                </div>

                {/* DEADLINE ALERTS */}

                <div className="analytics-panel">

                    <h3>Deadline Alerts</h3>

                    {deadlines.length === 0 && (

                        <p>No upcoming or overdue deadlines.</p>

                    )}

                    {deadlines.map(a => {

                        const remaining =
                            dayNumber(a.deadline) - today;

                        return (

                            <div
                                className="action-item"
                                key={a._id}
                            >

                                <strong>{a.company}</strong>

                                <p>{a.role}</p>

                                <p>
                                    Priority: {a.priority || "Medium"}
                                </p>

                                <p>
                                    Deadline: {formatDate(a.deadline)}
                                </p>

                                <p className={
                                    remaining <= 0
                                        ? "danger-text"
                                        : "warning-text"
                                }>

                                    {remaining < 0
                                        ? `${Math.abs(remaining)} days overdue`
                                        : remaining === 0
                                        ? "Due today"
                                        : `Due in ${remaining} days`}

                                </p>

                            </div>

                        );
                    })}

                </div>

            </div>

            {/* SKILL READINESS COMPACT SUMMARY */}

            <div className="analytics-panel dashboard-skill-widget">
                <div className="skill-panel-head">
                    <div>
                        <h3>Skill Intelligence Summary</h3>
                        <p className="muted-text">
                            Required skill readiness across your saved
                            internship opportunities.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => navigate("/skill-intelligence")}
                    >
                        Open Skill Intelligence →
                    </button>
                </div>

                {!skillSummary ? (
                    <p className="muted-text">
                        Visit Skill Intelligence to configure your Personal
                        Skill Profile and generate a learning roadmap.
                    </p>
                ) : (
                    <div className="dashboard-skill-body">
                        <div className="dashboard-skill-metric">
                            <span className="score-label">
                                Required Skill Coverage
                            </span>
                            <strong className="dashboard-skill-score">
                                {skillSummary.requiredSkillCoverage === null
                                    ? "Unavailable"
                                    : `${skillSummary.requiredSkillCoverage}%`}
                            </strong>
                            <small className="muted-text">
                                {skillSummary.uniqueRequiredCount > 0
                                    ? `${skillSummary.matchingRequiredCount} of ${skillSummary.uniqueRequiredCount} required skills across ${skillSummary.internshipsAnalyzed} analyzed internships`
                                    : "No explicit required skills found across saved internships yet"}
                            </small>
                        </div>

                        <div>
                            <p className="role-group-label">
                                Top 3 Missing Required Skills
                            </p>
                            {skillSummary.topMissingRequired?.length > 0 ? (
                                <div className="skill-chips">
                                    {skillSummary.topMissingRequired.map(
                                        item => (
                                            <span
                                                key={item.name}
                                                className="skill-chip missing"
                                            >
                                                {item.name} (
                                                {item.requiredCount} •{" "}
                                                {item.requiredDemandPercent}%)
                                            </span>
                                        )
                                    )}
                                </div>
                            ) : (
                                <span className="muted-text">
                                    {skillSummary.uniqueRequiredCount > 0
                                        ? "Great work — no missing required skills!"
                                        : "Analyze internship descriptions and add personal skills to track gaps."}
                                </span>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* TOP RANKED OPPORTUNITIES WIDGET */}

            <div className="analytics-panel dashboard-skill-widget">
                <div className="skill-panel-head">
                    <div>
                        <h3>Top Ranked Opportunities</h3>
                        <p className="muted-text">
                            Highest weighted-compatibility internships based on
                            your personal skills and ranking preferences.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => navigate("/opportunity-ranking")}
                    >
                        Open Opportunity Ranking →
                    </button>
                </div>

                {topRanked.length === 0 ? (
                    <p className="muted-text">
                        Insufficient data to display top ranked opportunities
                        yet. Add job descriptions or configure Ranking
                        Preferences to evaluate your applications.
                    </p>
                ) : (
                    <div className="dashboard-top-opps-list">
                        {topRanked.map(item => (
                            <div
                                key={item.applicationId}
                                className="dashboard-top-opp-card"
                            >
                                <div className="dashboard-top-opp-head">
                                    <strong>
                                        #{item.weightedRank} {item.company}
                                    </strong>
                                    <span className="privacy-pill">
                                        {item.overallScore}%
                                    </span>
                                </div>
                                <small>{item.role}</small>
                                <small className="muted-text">
                                    Data: {item.dataCompleteness}% • Req
                                    Skills:{" "}
                                    {item.requiredSkillCoverage === null
                                        ? "N/A"
                                        : `${item.requiredSkillCoverage}%`}
                                </small>
                            </div>
                        ))}
                    </div>
                )}
            </div>

        </section>

    );
}

export default Dashboard;
