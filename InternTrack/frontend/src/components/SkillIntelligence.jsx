import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SKILL_INTELLIGENCE_API, apiRequest } from "../api/client";
import SkillFilters from "./SkillFilters";
import SkillCoverage from "./SkillCoverage";
import SkillDemandChart from "./SkillDemandChart";
import SkillGapBreakdown from "./SkillGapBreakdown";
import LearningRoadmap from "./LearningRoadmap";
import SkillProfile from "./SkillProfile";

const INITIAL_FILTERS = {
    role: "All",
    company: "All",
    platform: "All",
    status: "All",
    workMode: "All",
    priority: "All",
    excludeRejectedAndSelected: false,
    skillCategory: "All",
    requirementType: "all",
    matchFilter: "all"
};

function buildAnalyticsQuery(filters) {
    const params = new URLSearchParams();
    if (filters.role && filters.role !== "All") params.set("role", filters.role);
    if (filters.company && filters.company !== "All")
        params.set("company", filters.company);
    if (filters.platform && filters.platform !== "All")
        params.set("platform", filters.platform);
    if (filters.status && filters.status !== "All")
        params.set("status", filters.status);
    if (filters.workMode && filters.workMode !== "All")
        params.set("workMode", filters.workMode);
    if (filters.priority && filters.priority !== "All")
        params.set("priority", filters.priority);
    if (filters.excludeRejectedAndSelected)
        params.set("excludeRejectedAndSelected", "true");
    if (filters.skillCategory && filters.skillCategory !== "All")
        params.set("skillCategory", filters.skillCategory);
    if (filters.requirementType && filters.requirementType !== "all")
        params.set("requirementType", filters.requirementType);
    if (filters.matchFilter && filters.matchFilter !== "all")
        params.set("matchFilter", filters.matchFilter);

    const query = params.toString();
    return query
        ? `${SKILL_INTELLIGENCE_API}/analytics?${query}`
        : `${SKILL_INTELLIGENCE_API}/analytics`;
}

function SkillIntelligence({ applications = [] }) {
    const location = useLocation();
    const navigate = useNavigate();

    const prefillTab = location.state?.tab || "overview";
    const prefillImportSkills = location.state?.prefillImportSkills || [];
    const importSourceLabel = location.state?.importSourceLabel || "";

    const [activeTab, setActiveTab] = useState(prefillTab);
    const [filters, setFilters] = useState(INITIAL_FILTERS);
    const [data, setData] = useState(null);
    const [resumeCandidates, setResumeCandidates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingCandidates, setLoadingCandidates] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const applicationsSignature = applications
        .map(
            app =>
                `${app._id}:${app.updatedAt || ""}:${app.status}:${app.priority}`
        )
        .join("|");

    const fetchAnalytics = useCallback(async (activeFilters = filters) => {
        const result = await apiRequest(buildAnalyticsQuery(activeFilters));
        setData(result);
        return result;
    }, [filters]);

    useEffect(() => {
        let cancelled = false;

        apiRequest(buildAnalyticsQuery(filters))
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
    }, [filters, applicationsSignature]);

    const loadResumeCandidates = useCallback(async () => {
        setLoadingCandidates(true);
        try {
            const res = await apiRequest(
                `${SKILL_INTELLIGENCE_API}/resume-import-candidates`
            );
            setResumeCandidates(res.candidates || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoadingCandidates(false);
        }
    }, []);

    useEffect(() => {
        if (activeTab === "profile") {
            let cancelled = false;
            apiRequest(`${SKILL_INTELLIGENCE_API}/resume-import-candidates`)
                .then(res => {
                    if (!cancelled) {
                        setResumeCandidates(res.candidates || []);
                    }
                })
                .catch(() => {});
            return () => {
                cancelled = true;
            };
        }
    }, [activeTab]);

    async function handleUpsertSkill(skillPayload) {
        setError("");
        setBusy(true);
        try {
            const res = await apiRequest(
                `${SKILL_INTELLIGENCE_API}/profile/skills`,
                {
                    method: "POST",
                    body: JSON.stringify(skillPayload)
                }
            );
            await fetchAnalytics(filters);
            return res;
        } catch (err) {
            setError(err.message);
            return null;
        } finally {
            setBusy(false);
        }
    }

    async function handleRemoveSkill(skillName) {
        setError("");
        setBusy(true);
        try {
            await apiRequest(
                `${SKILL_INTELLIGENCE_API}/profile/skills/${encodeURIComponent(
                    skillName
                )}`,
                { method: "DELETE" }
            );
            await fetchAnalytics(filters);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleImportResumeSkills(skillsList) {
        setError("");
        setBusy(true);
        try {
            const res = await apiRequest(
                `${SKILL_INTELLIGENCE_API}/profile/import-resume`,
                {
                    method: "POST",
                    body: JSON.stringify({ skills: skillsList })
                }
            );
            await fetchAnalytics(filters);
            await loadResumeCandidates();
            return res;
        } catch (err) {
            setError(err.message);
            return null;
        } finally {
            setBusy(false);
        }
    }

    async function handleUpdateProgress(skillName, status, notes) {
        setError("");
        setBusy(true);
        try {
            await apiRequest(
                `${SKILL_INTELLIGENCE_API}/roadmap/progress`,
                {
                    method: "PUT",
                    body: JSON.stringify({ skillName, status, notes })
                }
            );
            await fetchAnalytics(filters);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleSaveFocusPreferences(prefs) {
        setError("");
        setBusy(true);
        try {
            await apiRequest(`${SKILL_INTELLIGENCE_API}/profile`, {
                method: "PUT",
                body: JSON.stringify(prefs)
            });
            await fetchAnalytics(filters);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    const skillGap = data?.skillGap;
    const roadmap = data?.roadmap;
    const profile = data?.profile;

    return (
        <div className="skill-intelligence-page">
            <div className="page-heading">
                <div>
                    <h1>Skill Intelligence & Learning Roadmap</h1>
                    <p>
                        Understand required, preferred, and informational skills
                        across your saved internships, spot coverage gaps, and
                        build a prioritized learning plan.
                    </p>
                </div>

                <div className="skill-heading-actions">
                    <button
                        type="button"
                        className="secondary-button"
                        onClick={() => navigate("/job-analyzer")}
                    >
                        Analyze a Job Description
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab("profile")}
                    >
                        Manage My Skills ({profile?.skills?.length || 0})
                    </button>
                </div>
            </div>

            {error && (
                <p className="error" role="alert">
                    {error}
                </p>
            )}

            {loading && !data ? (
                <div className="analytics-panel loading-panel">
                    <p>
                        Analyzing saved internship requirements and generating
                        skill intelligence...
                    </p>
                </div>
            ) : (
                <>
                    <SkillCoverage
                        summary={skillGap?.summary}
                        excludedApplications={skillGap?.excludedApplications}
                    />

                    {/* ORGANIZED WORKSPACE TABS (PREVENTS EXCESSIVE SCROLLING) */}
                    <div
                        className="skill-tabs-bar"
                        role="tablist"
                        aria-label="Skill Intelligence sections"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "overview"}
                            className={
                                activeTab === "overview"
                                    ? "skill-tab-btn active"
                                    : "skill-tab-btn"
                            }
                            onClick={() => setActiveTab("overview")}
                        >
                            Demand & Roles
                        </button>

                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "gaps"}
                            className={
                                activeTab === "gaps"
                                    ? "skill-tab-btn active"
                                    : "skill-tab-btn"
                            }
                            onClick={() => setActiveTab("gaps")}
                        >
                            Skill Gap Breakdown (
                            {skillGap?.summary?.missingRequiredCount || 0} Gaps)
                        </button>

                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "roadmap"}
                            className={
                                activeTab === "roadmap"
                                    ? "skill-tab-btn active"
                                    : "skill-tab-btn"
                            }
                            onClick={() => setActiveTab("roadmap")}
                        >
                            Learning Roadmap (
                            {roadmap?.summary?.totalRecommended || 0})
                        </button>

                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "profile"}
                            className={
                                activeTab === "profile"
                                    ? "skill-tab-btn active"
                                    : "skill-tab-btn"
                            }
                            onClick={() => setActiveTab("profile")}
                        >
                            Personal Skill Profile (
                            {profile?.skills?.length || 0})
                        </button>
                    </div>

                    {activeTab !== "profile" && (
                        <SkillFilters
                            filters={filters}
                            filterOptions={skillGap?.filterOptions}
                            busy={busy}
                            onChange={setFilters}
                            onReset={() => setFilters(INITIAL_FILTERS)}
                        />
                    )}

                    {activeTab === "overview" && (
                        <SkillDemandChart
                            demandBySkill={skillGap?.demandBySkill}
                            demandByRole={skillGap?.demandByRole}
                            internshipsAnalyzed={
                                skillGap?.summary?.internshipsAnalyzed || 0
                            }
                        />
                    )}

                    {activeTab === "gaps" && (
                        <SkillGapBreakdown
                            gaps={skillGap?.gaps}
                            softSkills={skillGap?.softSkills}
                            categoryBreakdown={skillGap?.categoryBreakdown}
                        />
                    )}

                    {activeTab === "roadmap" && (
                        <LearningRoadmap
                            key={`${profile?.targetRole || ""}-${(
                                profile?.prioritizedApplicationIds || []
                            ).join(",")}`}
                            roadmap={roadmap}
                            profile={profile}
                            applications={applications}
                            busy={busy}
                            onUpdateProgress={handleUpdateProgress}
                            onConfirmAcquiredSkill={handleUpsertSkill}
                            onSaveFocusPreferences={handleSaveFocusPreferences}
                        />
                    )}

                    {activeTab === "profile" && (
                        <SkillProfile
                            profile={profile}
                            categories={skillGap?.filterOptions?.categories}
                            resumeCandidates={resumeCandidates}
                            prefillImportSkills={prefillImportSkills}
                            importSourceLabel={importSourceLabel}
                            loadingCandidates={loadingCandidates}
                            busy={busy}
                            onUpsertSkill={handleUpsertSkill}
                            onRemoveSkill={handleRemoveSkill}
                            onLoadCandidates={loadResumeCandidates}
                            onImportResumeSkills={handleImportResumeSkills}
                        />
                    )}
                </>
            )}
        </div>
    );
}

export default SkillIntelligence;
