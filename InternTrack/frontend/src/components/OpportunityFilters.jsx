const SORT_OPTIONS = [
    { value: "overall_score", label: "Overall Weighted Score (Default)" },
    { value: "required_skills", label: "Required Skill Coverage (%)" },
    { value: "stipend", label: "Highest Monthly Stipend" },
    { value: "completeness", label: "Data Completeness (%)" },
    { value: "deadline", label: "Nearest Deadline" },
    { value: "recent", label: "Most Recently Applied" }
];

function OpportunityFilters({
    filters,
    sortBy,
    filterOptions,
    busy,
    onFilterChange,
    onSortChange,
    onResetFilters
}) {
    const companies = filterOptions?.companies || [];
    const roles = filterOptions?.roles || [];
    const platforms = filterOptions?.platforms || [];
    const statuses = filterOptions?.statuses || [];
    const workModes = filterOptions?.workModes || [];
    const locations = filterOptions?.locations || [];
    const priorities = filterOptions?.priorities || [];

    const hasFilters = Boolean(
        (filters.company && filters.company !== "All") ||
            (filters.role && filters.role !== "All") ||
            (filters.platform && filters.platform !== "All") ||
            (filters.status && filters.status !== "All") ||
            (filters.workMode && filters.workMode !== "All") ||
            (filters.location && filters.location !== "All") ||
            (filters.priority && filters.priority !== "All") ||
            filters.minStipend ||
            filters.maxStipend ||
            filters.minScore ||
            filters.minRequiredCoverage ||
            (filters.completenessTier && filters.completenessTier !== "all") ||
            sortBy !== "overall_score"
    );

    function setField(name, value) {
        onFilterChange(prev => ({
            ...prev,
            [name]: value
        }));
    }

    return (
        <section
            className="analytics-panel opp-filters-panel"
            aria-label="Filter and sort opportunities"
        >
            <div className="skill-panel-head">
                <div>
                    <h3>Filter & Sort Opportunities</h3>
                    <p className="muted-text">
                        Display sorting changes card order only — every card
                        retains its true Weighted Compatibility Rank (#).
                    </p>
                </div>

                <div className="opp-sort-control">
                    <label htmlFor="opp-sort-select">
                        <span>Sort Display By</span>
                        <select
                            id="opp-sort-select"
                            value={sortBy}
                            disabled={busy}
                            onChange={e => onSortChange(e.target.value)}
                        >
                            {SORT_OPTIONS.map(opt => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <button
                        type="button"
                        className="secondary-button"
                        disabled={!hasFilters || busy}
                        onClick={onResetFilters}
                    >
                        Reset Filters
                    </button>
                </div>
            </div>

            {sortBy !== "overall_score" && (
                <p className="info-banner opp-sort-notice" role="status">
                    Display order sorted by{" "}
                    <strong>
                        {SORT_OPTIONS.find(o => o.value === sortBy)?.label}
                    </strong>
                    . Badges still reflect each opportunity&apos;s Weighted
                    Overall Rank (#).
                </p>
            )}

            <div className="opp-filter-grid">
                <label>
                    Company
                    <select
                        value={filters.company}
                        disabled={busy}
                        onChange={e => setField("company", e.target.value)}
                    >
                        <option value="All">All Companies</option>
                        {companies.map(c => (
                            <option key={c} value={c}>
                                {c}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Role
                    <select
                        value={filters.role}
                        disabled={busy}
                        onChange={e => setField("role", e.target.value)}
                    >
                        <option value="All">All Roles</option>
                        {roles.map(r => (
                            <option key={r} value={r}>
                                {r}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Platform
                    <select
                        value={filters.platform}
                        disabled={busy}
                        onChange={e => setField("platform", e.target.value)}
                    >
                        <option value="All">All Platforms</option>
                        {platforms.map(p => (
                            <option key={p} value={p}>
                                {p}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Status
                    <select
                        value={filters.status}
                        disabled={busy}
                        onChange={e => setField("status", e.target.value)}
                    >
                        <option value="All">All Statuses</option>
                        {statuses.map(s => (
                            <option key={s} value={s}>
                                {s}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Work Mode
                    <select
                        value={filters.workMode}
                        disabled={busy}
                        onChange={e => setField("workMode", e.target.value)}
                    >
                        <option value="All">All Work Modes</option>
                        {workModes.map(m => (
                            <option key={m} value={m}>
                                {m}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Location
                    <select
                        value={filters.location}
                        disabled={busy}
                        onChange={e => setField("location", e.target.value)}
                    >
                        <option value="All">All Locations</option>
                        {locations.map(loc => (
                            <option key={loc} value={loc}>
                                {loc}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Priority
                    <select
                        value={filters.priority}
                        disabled={busy}
                        onChange={e => setField("priority", e.target.value)}
                    >
                        <option value="All">All Priorities</option>
                        {priorities.map(p => (
                            <option key={p} value={p}>
                                {p}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Data Completeness Tier
                    <select
                        value={filters.completenessTier}
                        disabled={busy}
                        onChange={e =>
                            setField("completenessTier", e.target.value)
                        }
                    >
                        <option value="all">All Completeness Levels</option>
                        <option value="fully_evaluated">
                            Fully Evaluated (&gt;= 85%)
                        </option>
                        <option value="partially_evaluated">
                            Partially Evaluated (35% - 84%)
                        </option>
                        <option value="insufficient_data">
                            Insufficient Data (&lt; 35%)
                        </option>
                    </select>
                </label>

                <label>
                    Min Stipend (Monthly)
                    <input
                        type="number"
                        min="0"
                        placeholder="e.g. 15000"
                        value={filters.minStipend}
                        disabled={busy}
                        onChange={e => setField("minStipend", e.target.value)}
                    />
                </label>

                <label>
                    Max Stipend (Monthly)
                    <input
                        type="number"
                        min="0"
                        placeholder="e.g. 50000"
                        value={filters.maxStipend}
                        disabled={busy}
                        onChange={e => setField("maxStipend", e.target.value)}
                    />
                </label>

                <label>
                    Min Overall Score (%)
                    <input
                        type="number"
                        min="0"
                        max="100"
                        placeholder="e.g. 50"
                        value={filters.minScore}
                        disabled={busy}
                        onChange={e => setField("minScore", e.target.value)}
                    />
                </label>

                <label>
                    Min Required Skill Coverage (%)
                    <input
                        type="number"
                        min="0"
                        max="100"
                        placeholder="e.g. 50"
                        value={filters.minRequiredCoverage}
                        disabled={busy}
                        onChange={e =>
                            setField("minRequiredCoverage", e.target.value)
                        }
                    />
                </label>
            </div>
        </section>
    );
}

export default OpportunityFilters;
