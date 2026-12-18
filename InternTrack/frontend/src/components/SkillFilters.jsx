function SkillFilters({
    filters,
    filterOptions,
    busy,
    onChange,
    onReset
}) {
    const roles = filterOptions?.roles || [];
    const companies = filterOptions?.companies || [];
    const platforms = filterOptions?.platforms || [];
    const statuses = filterOptions?.statuses || [];
    const workModes = filterOptions?.workModes || [];
    const priorities = filterOptions?.priorities || [];
    const categories = filterOptions?.categories || [];

    const hasActiveFilters = Boolean(
        (filters.role && filters.role !== "All") ||
            (filters.company && filters.company !== "All") ||
            (filters.platform && filters.platform !== "All") ||
            (filters.status && filters.status !== "All") ||
            (filters.workMode && filters.workMode !== "All") ||
            (filters.priority && filters.priority !== "All") ||
            (filters.skillCategory && filters.skillCategory !== "All") ||
            (filters.requirementType && filters.requirementType !== "all") ||
            (filters.matchFilter && filters.matchFilter !== "all") ||
            filters.excludeRejectedAndSelected
    );

    function handleField(name, value) {
        onChange(prev => ({
            ...prev,
            [name]: value
        }));
    }

    return (
        <section
            className="analytics-panel skill-filters-panel"
            aria-label="Skill analytics filters"
        >
            <div className="skill-panel-head">
                <div>
                    <h3>Filter Saved Internships & Skills</h3>
                    <p className="muted-text">
                        Recalculate demand, coverage, and gaps across specific
                        roles, platforms, statuses, or skill tiers.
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

            <div className="skill-filter-grid">
                <label>
                    Internship Role
                    <select
                        value={filters.role}
                        onChange={e => handleField("role", e.target.value)}
                        disabled={busy}
                    >
                        <option value="All">All Roles</option>
                        {roles.map(role => (
                            <option key={role} value={role}>
                                {role}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Company
                    <select
                        value={filters.company}
                        onChange={e => handleField("company", e.target.value)}
                        disabled={busy}
                    >
                        <option value="All">All Companies</option>
                        {companies.map(company => (
                            <option key={company} value={company}>
                                {company}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Platform
                    <select
                        value={filters.platform}
                        onChange={e => handleField("platform", e.target.value)}
                        disabled={busy}
                    >
                        <option value="All">All Platforms</option>
                        {platforms.map(platform => (
                            <option key={platform} value={platform}>
                                {platform}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Application Status
                    <select
                        value={filters.status}
                        onChange={e => handleField("status", e.target.value)}
                        disabled={busy}
                    >
                        <option value="All">All Statuses</option>
                        {statuses.map(status => (
                            <option key={status} value={status}>
                                {status}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Work Mode
                    <select
                        value={filters.workMode}
                        onChange={e => handleField("workMode", e.target.value)}
                        disabled={busy}
                    >
                        <option value="All">All Work Modes</option>
                        {workModes.map(mode => (
                            <option key={mode} value={mode}>
                                {mode}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Application Priority
                    <select
                        value={filters.priority}
                        onChange={e => handleField("priority", e.target.value)}
                        disabled={busy}
                    >
                        <option value="All">All Priorities</option>
                        {priorities.map(priority => (
                            <option key={priority} value={priority}>
                                {priority}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Skill Category
                    <select
                        value={filters.skillCategory}
                        onChange={e =>
                            handleField("skillCategory", e.target.value)
                        }
                        disabled={busy}
                    >
                        <option value="All">All Categories</option>
                        {categories.map(category => (
                            <option key={category} value={category}>
                                {category}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Skill Requirement Tier
                    <select
                        value={filters.requirementType}
                        onChange={e =>
                            handleField("requirementType", e.target.value)
                        }
                        disabled={busy}
                    >
                        <option value="all">
                            All Tiers (Required, Preferred, Inferred)
                        </option>
                        <option value="required">Explicitly Required</option>
                        <option value="preferred">Preferred Only / Tier</option>
                        <option value="inferred">Inferred Only / Tier</option>
                    </select>
                </label>

                <label>
                    Profile Match Status
                    <select
                        value={filters.matchFilter}
                        onChange={e =>
                            handleField("matchFilter", e.target.value)
                        }
                        disabled={busy}
                    >
                        <option value="all">All Skills</option>
                        <option value="matching">Matching My Profile</option>
                        <option value="missing">Missing From My Profile</option>
                    </select>
                </label>
            </div>

            <label className="checkbox-row skill-exclude-toggle">
                <input
                    type="checkbox"
                    checked={Boolean(filters.excludeRejectedAndSelected)}
                    onChange={e =>
                        handleField(
                            "excludeRejectedAndSelected",
                            e.target.checked
                        )
                    }
                    disabled={busy}
                />
                <span>
                    Exclude Rejected and Selected applications from analysis
                </span>
            </label>
        </section>
    );
}

export default SkillFilters;
