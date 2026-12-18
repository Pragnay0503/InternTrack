function PipelineFilters({
    filters,
    platforms = [],
    totalCount,
    filteredCount,
    busy,
    onChange,
    onReset
}) {
    const hasActiveFilters = Boolean(
        filters.search.trim() ||
            filters.platform !== "All" ||
            filters.priority !== "All" ||
            filters.workMode !== "All" ||
            filters.deadline !== "All"
    );

    function setField(field, value) {
        onChange(prev => ({
            ...prev,
            [field]: value
        }));
    }

    return (
        <section
            className="analytics-panel pipeline-filters-panel"
            aria-label="Filter pipeline applications"
        >
            <div className="skill-panel-head">
                <div>
                    <h3>Filter Recruitment Pipeline</h3>
                    <p className="muted-text">
                        Showing <strong>{filteredCount}</strong> of{" "}
                        <strong>{totalCount}</strong> internship applications
                        across 5 stages.
                    </p>
                </div>

                <button
                    type="button"
                    className="secondary-button"
                    disabled={!hasActiveFilters || busy}
                    onClick={onReset}
                >
                    Reset Filters
                </button>
            </div>

            <div className="pipeline-filter-grid">
                <label>
                    Search Company or Role
                    <input
                        type="search"
                        placeholder="Search company or internship role..."
                        value={filters.search}
                        disabled={busy}
                        onChange={e => setField("search", e.target.value)}
                    />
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
                    Priority
                    <select
                        value={filters.priority}
                        disabled={busy}
                        onChange={e => setField("priority", e.target.value)}
                    >
                        <option value="All">All Priorities</option>
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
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
                        <option value="Remote">Remote</option>
                        <option value="Hybrid">Hybrid</option>
                        <option value="On-site">On-site</option>
                        <option value="Not specified">Not specified</option>
                    </select>
                </label>

                <label>
                    Deadline
                    <select
                        value={filters.deadline}
                        disabled={busy}
                        onChange={e => setField("deadline", e.target.value)}
                    >
                        <option value="All">All Deadlines</option>
                        <option value="overdue">Overdue</option>
                        <option value="due_7">Due Within 7 Days</option>
                        <option value="upcoming">Upcoming (&gt; 7 Days)</option>
                        <option value="none">No Deadline</option>
                    </select>
                </label>
            </div>
        </section>
    );
}

export default PipelineFilters;
