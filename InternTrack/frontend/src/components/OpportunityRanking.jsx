import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    APPLICATIONS_API,
    OPPORTUNITY_RANKING_API,
    apiRequest
} from "../api/client";
import RankingPreferences from "./RankingPreferences";
import OpportunityFilters from "./OpportunityFilters";
import RankedOpportunityCard from "./RankedOpportunityCard";
import OpportunityComparison from "./OpportunityComparison";

const INITIAL_FILTERS = {
    company: "All",
    role: "All",
    platform: "All",
    status: "All",
    workMode: "All",
    location: "All",
    priority: "All",
    minStipend: "",
    maxStipend: "",
    minScore: "",
    minRequiredCoverage: "",
    completenessTier: "all"
};

function buildRankingsUrl(filters, sortBy) {
    const params = new URLSearchParams();
    if (filters.company && filters.company !== "All")
        params.set("company", filters.company);
    if (filters.role && filters.role !== "All")
        params.set("role", filters.role);
    if (filters.platform && filters.platform !== "All")
        params.set("platform", filters.platform);
    if (filters.status && filters.status !== "All")
        params.set("status", filters.status);
    if (filters.workMode && filters.workMode !== "All")
        params.set("workMode", filters.workMode);
    if (filters.location && filters.location !== "All")
        params.set("location", filters.location);
    if (filters.priority && filters.priority !== "All")
        params.set("priority", filters.priority);
    if (filters.minStipend) params.set("minStipend", filters.minStipend);
    if (filters.maxStipend) params.set("maxStipend", filters.maxStipend);
    if (filters.minScore) params.set("minScore", filters.minScore);
    if (filters.minRequiredCoverage)
        params.set("minRequiredCoverage", filters.minRequiredCoverage);
    if (filters.completenessTier && filters.completenessTier !== "all")
        params.set("completenessTier", filters.completenessTier);
    if (sortBy && sortBy !== "overall_score") params.set("sortBy", sortBy);

    const qs = params.toString();
    return qs
        ? `${OPPORTUNITY_RANKING_API}/rankings?${qs}`
        : `${OPPORTUNITY_RANKING_API}/rankings`;
}

function OpportunityRanking({
    applications = [],
    onApplicationUpdated,
    onEditApplication
}) {
    const navigate = useNavigate();

    const [activeTab, setActiveTab] = useState("rankings");
    const [filters, setFilters] = useState(INITIAL_FILTERS);
    const [sortBy, setSortBy] = useState("overall_score");
    const [data, setData] = useState(null);
    const [selectedCompareIds, setSelectedCompareIds] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [statusBanner, setStatusBanner] = useState("");

    const applicationsSignature = applications
        .map(
            a =>
                `${a._id}:${a.updatedAt || ""}:${a.status}:${a.priority}:${a.stipend}:${a.workMode}`
        )
        .join("|");

    const reloadRankings = useCallback(
        async (nextFilters = filters, nextSortBy = sortBy) => {
            const result = await apiRequest(
                buildRankingsUrl(nextFilters, nextSortBy)
            );
            setData(result);
            return result;
        },
        [filters, sortBy]
    );

    useEffect(() => {
        let cancelled = false;

        apiRequest(buildRankingsUrl(filters, sortBy))
            .then(result => {
                if (!cancelled) {
                    setData(result);
                    setError("");
                }
            })
            .catch(err => {
                if (!cancelled) {
                    setError(err.message);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [filters, sortBy, applicationsSignature]);

    async function handleSavePreferences(payload) {
        setError("");
        setStatusBanner("");
        setBusy(true);
        try {
            await apiRequest(`${OPPORTUNITY_RANKING_API}/preferences`, {
                method: "PUT",
                body: JSON.stringify(payload)
            });
            await reloadRankings(filters, sortBy);
            setStatusBanner(
                "Ranking preferences saved and scores recalculated."
            );
            setActiveTab("rankings");
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleResetPreferences() {
        setError("");
        setStatusBanner("");
        setBusy(true);
        try {
            await apiRequest(`${OPPORTUNITY_RANKING_API}/preferences/reset`, {
                method: "POST"
            });
            await reloadRankings(filters, sortBy);
            setStatusBanner(
                "Ranking weights and preferences reset to defaults."
            );
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function handlePriorityChange(applicationId, nextPriority) {
        setError("");
        setStatusBanner("");
        setBusy(true);
        try {
            const updated = await apiRequest(
                `${APPLICATIONS_API}/${applicationId}`,
                {
                    method: "PUT",
                    body: JSON.stringify({ priority: nextPriority })
                }
            );
            onApplicationUpdated?.(updated);
            await reloadRankings(filters, sortBy);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    function toggleCompare(applicationId) {
        setSelectedCompareIds(prev => {
            if (prev.includes(applicationId)) {
                return prev.filter(id => id !== applicationId);
            }
            if (prev.length >= 3) {
                return prev;
            }
            return [...prev, applicationId];
        });
    }

    const ranking = data?.ranking;
    const summary = ranking?.summary;
    const preferences = data?.preferences;
    const evaluatedOpportunities = ranking?.evaluatedOpportunities || [];
    const insufficientOpportunities =
        ranking?.insufficientDataOpportunities || [];
    const allDisplayed = ranking?.rankedOpportunities || [];

    const comparedItems = selectedCompareIds
        .map(id => allDisplayed.find(item => item.applicationId === id))
        .filter(Boolean);

    return (
        <div className="opportunity-ranking-page">
            <div className="page-heading">
                <div>
                    <h1>Intelligent Opportunity Ranking</h1>
                    <p>
                        Prioritize your saved internships using customizable,
                        transparent weighted scoring across skills, stipend,
                        role relevance, work mode, and location.
                    </p>
                </div>

                <div className="skill-heading-actions">
                    <button
                        type="button"
                        className="secondary-button"
                        onClick={() =>
                            navigate("/skill-intelligence", {
                                state: { tab: "profile" }
                            })
                        }
                    >
                        Edit My Skills ({data?.personalSkillsCount ?? 0})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab("preferences")}
                    >
                        Configure Weights & Preferences
                    </button>
                </div>
            </div>

            {error && (
                <p className="error" role="alert">
                    {error}
                </p>
            )}

            {statusBanner && (
                <p className="success-banner" role="status">
                    {statusBanner}
                </p>
            )}

            {loading && !data ? (
                <div className="analytics-panel loading-panel">
                    <p>Evaluating internship opportunities...</p>
                </div>
            ) : (
                <>
                    {/* SUMMARY CARDS */}
                    <div className="opp-summary-grid">
                        <div className="stat-card">
                            <p>Opportunities Evaluated</p>
                            <h2>{summary?.totalEvaluated || 0}</h2>
                            <small className="muted-text">
                                Out of {summary?.totalApplications || 0} saved
                                applications
                            </small>
                        </div>

                        <div className="stat-card">
                            <p>Strong Compatibility (&gt;= 75%)</p>
                            <h2>{summary?.strongCompatibilityCount || 0}</h2>
                            <small className="muted-text">
                                High multi-factor alignment
                            </small>
                        </div>

                        <div className="stat-card">
                            <p>Incomplete Information</p>
                            <h2>{summary?.incompleteInfoCount || 0}</h2>
                            <small className="muted-text">
                                {summary?.insufficientDataCount || 0} with
                                Insufficient Data (&lt;35%)
                            </small>
                        </div>

                        <div className="stat-card">
                            <p>Highest-Ranked Opportunity</p>
                            <h2 className="highest-opp-title">
                                {summary?.highestRanked
                                    ? `${summary.highestRanked.company} (${summary.highestRanked.overallScore}%)`
                                    : "Insufficient Data"}
                            </h2>
                            <small className="muted-text">
                                {summary?.highestRanked
                                    ? `${summary.highestRanked.role} • ${summary.highestRanked.dataCompleteness}% data`
                                    : "Add JDs or preferences to generate a rank"}
                            </small>
                        </div>
                    </div>

                    <p className="estimate-disclaimer">
                        {summary?.disclaimer}
                        {(summary?.excludedByStatusCount > 0 ||
                            summary?.excludedBelowMinStipendCount > 0) && (
                            <>
                                {" "}
                                ({summary.excludedByStatusCount} excluded by
                                Rejected/Selected preference,{" "}
                                {summary.excludedBelowMinStipendCount} below
                                minimum stipend)
                            </>
                        )}
                    </p>

                    {/* ORGANIZED WORKSPACE TABS */}
                    <div
                        className="skill-tabs-bar"
                        role="tablist"
                        aria-label="Opportunity Ranking sections"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "rankings"}
                            className={
                                activeTab === "rankings"
                                    ? "skill-tab-btn active"
                                    : "skill-tab-btn"
                            }
                            onClick={() => setActiveTab("rankings")}
                        >
                            Ranked Opportunities ({allDisplayed.length})
                        </button>

                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "preferences"}
                            className={
                                activeTab === "preferences"
                                    ? "skill-tab-btn active"
                                    : "skill-tab-btn"
                            }
                            onClick={() => setActiveTab("preferences")}
                        >
                            Preferences & Weights
                        </button>

                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "compare"}
                            className={
                                activeTab === "compare"
                                    ? "skill-tab-btn active"
                                    : "skill-tab-btn"
                            }
                            onClick={() => setActiveTab("compare")}
                        >
                            Compare Side by Side ({comparedItems.length}/3)
                        </button>
                    </div>

                    {activeTab === "preferences" && (
                        <RankingPreferences
                            key={`${preferences?.updatedAt || "init"}-${
                                preferences?.targetRoles?.join(",") || ""
                            }`}
                            preferences={preferences}
                            defaultWeights={data?.defaultWeights}
                            busy={busy}
                            onSavePreferences={handleSavePreferences}
                            onResetPreferences={handleResetPreferences}
                        />
                    )}

                    {activeTab === "compare" && (
                        <OpportunityComparison
                            selectedOpportunities={comparedItems}
                            onRemoveCompare={id =>
                                setSelectedCompareIds(prev =>
                                    prev.filter(x => x !== id)
                                )
                            }
                            onClearCompare={() => setSelectedCompareIds([])}
                        />
                    )}

                    {activeTab === "rankings" && (
                        <div className="opp-rankings-stack">
                            <OpportunityFilters
                                filters={filters}
                                sortBy={sortBy}
                                filterOptions={ranking?.filterOptions}
                                busy={busy}
                                onFilterChange={setFilters}
                                onSortChange={setSortBy}
                                onResetFilters={() => {
                                    setFilters(INITIAL_FILTERS);
                                    setSortBy("overall_score");
                                }}
                            />

                            {allDisplayed.length === 0 ? (
                                <div className="empty-state">
                                    <h3>No matching internship opportunities</h3>
                                    <p>
                                        Add internship applications, reset
                                        filters, or adjust your Rejected /
                                        Selected inclusion settings in
                                        Preferences.
                                    </p>
                                </div>
                            ) : (
                                <>
                                    {/* EVALUATED OPPORTUNITIES SECTION */}
                                    <section
                                        className="opp-tier-section"
                                        aria-label="Evaluated ranked opportunities"
                                    >
                                        <div className="opp-section-heading">
                                            <h2>
                                                Evaluated Opportunities (
                                                {evaluatedOpportunities.length})
                                            </h2>
                                            <span className="muted-text">
                                                Fully Evaluated (&gt;= 85% data)
                                                and Partially Evaluated (35% -
                                                84% data). Ties break by Data
                                                Completeness, Required Skill
                                                Coverage, and Application ID.
                                            </span>
                                        </div>

                                        {evaluatedOpportunities.length === 0 ? (
                                            <div className="analytics-panel">
                                                <p className="muted-text">
                                                    No opportunities meet the
                                                    35% minimum factor
                                                    completeness threshold yet.
                                                    Set your Preferences
                                                    (Desired Stipend, Target
                                                    Roles, Work Mode, or Cities)
                                                    or extract Job Descriptions
                                                    below.
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="ranked-cards-list">
                                                {evaluatedOpportunities.map(
                                                    opp => (
                                                        <RankedOpportunityCard
                                                            key={
                                                                opp.applicationId
                                                            }
                                                            opportunity={opp}
                                                            isCompared={selectedCompareIds.includes(
                                                                opp.applicationId
                                                            )}
                                                            compareLimitReached={
                                                                selectedCompareIds.length >=
                                                                3
                                                            }
                                                            busy={busy}
                                                            onToggleCompare={
                                                                toggleCompare
                                                            }
                                                            onPriorityChange={
                                                                handlePriorityChange
                                                            }
                                                            onEditApplication={id => {
                                                                const matched =
                                                                    applications.find(
                                                                        a =>
                                                                            a._id ===
                                                                            id
                                                                    );
                                                                if (matched) {
                                                                    onEditApplication?.(
                                                                        matched
                                                                    );
                                                                }
                                                            }}
                                                            onAnalyzeResume={id =>
                                                                navigate(
                                                                    `/resume-analyzer?applicationId=${encodeURIComponent(
                                                                        id
                                                                    )}`
                                                                )
                                                            }
                                                            onViewMissingSkills={() =>
                                                                navigate(
                                                                    "/skill-intelligence",
                                                                    {
                                                                        state: {
                                                                            tab: "gaps"
                                                                        }
                                                                    }
                                                                )
                                                            }
                                                            onOpenJobAnalyzer={id =>
                                                                navigate(
                                                                    "/job-analyzer",
                                                                    {
                                                                        state: {
                                                                            applicationId:
                                                                                id
                                                                        }
                                                                    }
                                                                )
                                                            }
                                                        />
                                                    )
                                                )}
                                            </div>
                                        )}
                                    </section>

                                    {/* INSUFFICIENT DATA SECTION (SEPARATE SO IT NEVER MISLEADS) */}
                                    {insufficientOpportunities.length > 0 && (
                                        <section
                                            className="opp-tier-section"
                                            aria-label="Opportunities with insufficient data"
                                        >
                                            <div className="opp-section-heading">
                                                <h2>
                                                    Insufficient Data (
                                                    {
                                                        insufficientOpportunities.length
                                                    }
                                                    )
                                                </h2>
                                                <span className="muted-text">
                                                    Shown separately so
                                                    poorly documented postings
                                                    never distort top rankings.
                                                    Add job descriptions or
                                                    preferences to evaluate
                                                    them.
                                                </span>
                                            </div>

                                            <div className="ranked-cards-list">
                                                {insufficientOpportunities.map(
                                                    opp => (
                                                        <RankedOpportunityCard
                                                            key={
                                                                opp.applicationId
                                                            }
                                                            opportunity={opp}
                                                            isCompared={selectedCompareIds.includes(
                                                                opp.applicationId
                                                            )}
                                                            compareLimitReached={
                                                                selectedCompareIds.length >=
                                                                3
                                                            }
                                                            busy={busy}
                                                            onToggleCompare={
                                                                toggleCompare
                                                            }
                                                            onPriorityChange={
                                                                handlePriorityChange
                                                            }
                                                            onEditApplication={id => {
                                                                const matched =
                                                                    applications.find(
                                                                        a =>
                                                                            a._id ===
                                                                            id
                                                                    );
                                                                if (matched) {
                                                                    onEditApplication?.(
                                                                        matched
                                                                    );
                                                                }
                                                            }}
                                                            onAnalyzeResume={id =>
                                                                navigate(
                                                                    `/resume-analyzer?applicationId=${encodeURIComponent(
                                                                        id
                                                                    )}`
                                                                )
                                                            }
                                                            onViewMissingSkills={() =>
                                                                navigate(
                                                                    "/skill-intelligence",
                                                                    {
                                                                        state: {
                                                                            tab: "gaps"
                                                                        }
                                                                    }
                                                                )
                                                            }
                                                            onOpenJobAnalyzer={id =>
                                                                navigate(
                                                                    "/job-analyzer",
                                                                    {
                                                                        state: {
                                                                            applicationId:
                                                                                id
                                                                        }
                                                                    }
                                                                )
                                                            }
                                                        />
                                                    )
                                                )}
                                            </div>
                                        </section>
                                    )}
                                </>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

export default OpportunityRanking;
