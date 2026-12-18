import { useState } from "react";

const LEARNING_STATUSES = ["Not Started", "Learning", "Completed"];

function LearningRoadmapCard({
    item,
    index,
    busy,
    onUpdateProgress,
    onConfirmAcquiredSkill
}) {
    const [noteDraft, setNoteDraft] = useState(item.progress?.notes || "");
    const [confirmProficiency, setConfirmProficiency] = useState("Beginner");
    const currentStatus = item.progress?.status || "Not Started";
    const needsConfirmation = Boolean(item.progress?.needsProfileConfirmation);

    return (
        <article
            className={`analytics-panel roadmap-card priority-border-${item.learningPriority.toLowerCase()}`}
        >
            <div className="roadmap-card-top">
                <div className="roadmap-title-block">
                    <span className="roadmap-rank">#{index + 1}</span>
                    <div>
                        <h4>{item.skillName}</h4>
                        <div className="gap-meta-line">
                            <span
                                className={`priority-pill priority-${item.learningPriority.toLowerCase()}`}
                            >
                                {item.learningPriority} Priority
                            </span>
                            <span
                                className={`tier-pill tier-${item.requirementTier.toLowerCase()}`}
                            >
                                {item.requirementTier}
                            </span>
                            <span className="category-pill">
                                {item.category}
                            </span>
                            <span className="privacy-pill">
                                {item.internshipsRequiringCount} internship
                                {item.internshipsRequiringCount === 1
                                    ? ""
                                    : "s"}{" "}
                                ({item.demandPercent ?? 0}%)
                            </span>
                        </div>
                    </div>
                </div>

                <div className="roadmap-status-controls" role="group" aria-label={`Progress for ${item.skillName}`}>
                    {LEARNING_STATUSES.map(status => (
                        <button
                            key={status}
                            type="button"
                            disabled={busy}
                            className={
                                currentStatus === status
                                    ? "mode-btn active"
                                    : "mode-btn"
                            }
                            onClick={() =>
                                onUpdateProgress(
                                    item.skillName,
                                    status,
                                    noteDraft
                                )
                            }
                        >
                            {status}
                        </button>
                    ))}
                </div>
            </div>

            <p className="roadmap-reason">
                <strong>Why prioritized:</strong> {item.reason}
            </p>

            {item.prerequisites?.length > 0 && (
                <div className="roadmap-prereqs">
                    <strong>Prerequisites:</strong>
                    <div className="skill-chips">
                        {item.prerequisites.map(prereq => (
                            <span
                                key={prereq.name}
                                className={`skill-chip ${
                                    prereq.met ? "matched" : "extra"
                                }`}
                            >
                                {prereq.met ? "✓ Met:" : "Prep:"} {prereq.name}
                            </span>
                        ))}
                    </div>
                </div>
            )}

            <div className="roadmap-content-grid">
                <div>
                    <h5>Curated Learning Topics</h5>
                    <ul className="roadmap-list">
                        {item.learningTopics.map(topic => (
                            <li key={topic}>{topic}</li>
                        ))}
                    </ul>
                </div>

                <div>
                    <h5>Hands-On Practice Exercises</h5>
                    <ul className="roadmap-list">
                        {item.practiceExercises.map(exercise => (
                            <li key={exercise}>{exercise}</li>
                        ))}
                    </ul>

                    <div className="mini-project-box">
                        <strong>Suggested Mini-Project:</strong>
                        <p>{item.miniProject}</p>
                    </div>
                </div>
            </div>

            <div className="roadmap-note-row">
                <input
                    type="text"
                    aria-label={`Study notes for ${item.skillName}`}
                    placeholder="Optional study notes (persisted automatically when saved)..."
                    value={noteDraft}
                    maxLength={1000}
                    onChange={e => setNoteDraft(e.target.value)}
                    disabled={busy}
                />
                <button
                    type="button"
                    className="secondary-button"
                    disabled={busy}
                    onClick={() =>
                        onUpdateProgress(
                            item.skillName,
                            currentStatus,
                            noteDraft
                        )
                    }
                >
                    Save Note
                </button>
            </div>

            {needsConfirmation && (
                <div className="confirm-acquisition-banner" role="status">
                    <div>
                        <strong>Skill completed!</strong> Confirm that you have
                        acquired <strong>{item.skillName}</strong> before adding
                        it to your confirmed Personal Skill Profile:
                    </div>
                    <div className="confirm-acquisition-controls">
                        <select
                            aria-label={`Initial proficiency for ${item.skillName}`}
                            value={confirmProficiency}
                            onChange={e =>
                                setConfirmProficiency(e.target.value)
                            }
                            disabled={busy}
                        >
                            <option value="Beginner">Beginner</option>
                            <option value="Intermediate">Intermediate</option>
                            <option value="Advanced">Advanced</option>
                            <option value="Not specified">Not specified</option>
                        </select>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                                onConfirmAcquiredSkill({
                                    name: item.skillName,
                                    category: item.category,
                                    proficiency: confirmProficiency,
                                    source: "learning_confirmed",
                                    markConfirmedLearning: true
                                })
                            }
                        >
                            Confirm & Add to Skill Profile
                        </button>
                    </div>
                </div>
            )}
        </article>
    );
}

function LearningRoadmap({
    roadmap,
    profile,
    applications = [],
    busy,
    onUpdateProgress,
    onConfirmAcquiredSkill,
    onSaveFocusPreferences
}) {
    const items = roadmap?.items || [];
    const summary = roadmap?.summary || {};
    const availableRoles = [
        ...new Set(
            applications.map(a => String(a.role || "").trim()).filter(Boolean)
        )
    ].sort();

    const [targetRoleDraft, setTargetRoleDraft] = useState(
        profile?.targetRole || ""
    );
    const [prioritizedIdsDraft, setPrioritizedIdsDraft] = useState(
        profile?.prioritizedApplicationIds || []
    );
    const [statusFilter, setStatusFilter] = useState("All");

    const filteredItems = items.filter(item => {
        if (statusFilter === "All") return true;
        return (item.progress?.status || "Not Started") === statusFilter;
    });

    function togglePrioritizedApp(appId) {
        setPrioritizedIdsDraft(prev =>
            prev.includes(appId)
                ? prev.filter(id => id !== appId)
                : [...prev, appId]
        );
    }

    const focusChanged =
        targetRoleDraft !== (profile?.targetRole || "") ||
        JSON.stringify([...prioritizedIdsDraft].sort()) !==
            JSON.stringify(
                [...(profile?.prioritizedApplicationIds || [])].sort()
            );

    return (
        <section className="roadmap-stack" aria-label="Personalized learning roadmap">
            {/* OVERALL PROGRESS HEADER */}
            <div className="analytics-panel">
                <div className="skill-panel-head">
                    <div>
                        <h3>Personalized Learning Roadmap Progress</h3>
                        <p className="muted-text">
                            Curated, rule-based study plans generated from missing
                            skills across your analyzed internship postings.
                            Progress is preserved even when filters change.
                        </p>
                    </div>
                    <span className="privacy-pill">
                        {summary.totalRecommended || 0} Recommended Skill
                        {summary.totalRecommended === 1 ? "" : "s"}
                    </span>
                </div>

                <div className="roadmap-progress-overview">
                    <div className="chart-label">
                        <span>
                            Completed: <strong>{summary.completedCount || 0}</strong> •
                            Learning: <strong>{summary.learningCount || 0}</strong> •
                            Not Started:{" "}
                            <strong>{summary.notStartedCount || 0}</strong>
                            {summary.pendingConfirmationCount > 0 && (
                                <span className="warning-text">
                                    {" "}
                                    ({summary.pendingConfirmationCount} awaiting
                                    profile confirmation)
                                </span>
                            )}
                        </span>
                        <strong>
                            {summary.overallProgressPercent === null ||
                            summary.overallProgressPercent === undefined
                                ? "N/A"
                                : `${summary.overallProgressPercent}%`}
                        </strong>
                    </div>
                    <div className="chart-track">
                        <div
                            className="chart-fill demand-fill-matched"
                            style={{
                                width: `${summary.overallProgressPercent ?? 0}%`
                            }}
                        />
                    </div>
                </div>

                <p className="estimate-disclaimer">
                    {roadmap?.rankingExplanation}
                </p>
            </div>

            {/* TARGET ROLE & PRIORITY SETTINGS */}
            <div className="analytics-panel">
                <div className="skill-panel-head">
                    <div>
                        <h4>Target Role & Priority Applications</h4>
                        <p className="muted-text">
                            Boost roadmap ranking for roles matching your target
                            focus and your selected priority applications (High
                            priority applications are automatically boosted).
                        </p>
                    </div>
                    <button
                        type="button"
                        disabled={busy || !focusChanged}
                        onClick={() =>
                            onSaveFocusPreferences({
                                targetRole: targetRoleDraft,
                                prioritizedApplicationIds: prioritizedIdsDraft
                            })
                        }
                    >
                        Save & Recalculate Ranking
                    </button>
                </div>

                <div className="roadmap-focus-grid">
                    <label>
                        Target Role Focus (Optional)
                        <input
                            type="text"
                            list="target-role-suggestions"
                            placeholder="e.g. Data Analyst, Backend Intern..."
                            value={targetRoleDraft}
                            maxLength={100}
                            onChange={e => setTargetRoleDraft(e.target.value)}
                            disabled={busy}
                        />
                        <datalist id="target-role-suggestions">
                            {availableRoles.map(role => (
                                <option key={role} value={role} />
                            ))}
                        </datalist>
                    </label>

                    <div>
                        <span className="focus-sublabel">
                            Priority Internships ({prioritizedIdsDraft.length}{" "}
                            selected)
                        </span>
                        {applications.length === 0 ? (
                            <p className="muted-text">
                                No saved applications to prioritize yet.
                            </p>
                        ) : (
                            <div className="priority-apps-chips">
                                {applications.slice(0, 12).map(app => {
                                    const checked = prioritizedIdsDraft.includes(
                                        app._id
                                    );
                                    return (
                                        <label
                                            key={app._id}
                                            className={`priority-app-chip ${
                                                checked ? "selected" : ""
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                disabled={busy}
                                                onChange={() =>
                                                    togglePrioritizedApp(
                                                        app._id
                                                    )
                                                }
                                            />
                                            <span>
                                                {app.company} — {app.role} (
                                                {app.priority || "Medium"})
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ROADMAP STATUS FILTER & CARDS */}
            <div className="roadmap-toolbar">
                <div className="mode-toggle" role="group" aria-label="Filter roadmap by learning status">
                    {["All", ...LEARNING_STATUSES].map(status => (
                        <button
                            key={status}
                            type="button"
                            className={
                                statusFilter === status
                                    ? "mode-btn active"
                                    : "mode-btn"
                            }
                            onClick={() => setStatusFilter(status)}
                        >
                            {status}
                        </button>
                    ))}
                </div>
                <span className="muted-text">
                    High: {summary.highPriorityCount || 0} • Medium:{" "}
                    {summary.mediumPriorityCount || 0} • Low:{" "}
                    {summary.lowPriorityCount || 0}
                </span>
            </div>

            {filteredItems.length === 0 ? (
                <div className="empty-state">
                    <h3>No roadmap items in this view</h3>
                    <p>
                        {items.length === 0
                            ? "All skills extracted from the currently analyzed internships are already confirmed in your Personal Skill Profile, or no analyzed internship skills are available yet."
                            : `No roadmap skills are currently marked "${statusFilter}". Switch tabs above to see all items.`}
                    </p>
                </div>
            ) : (
                <div className="roadmap-cards-list">
                    {filteredItems.map((item, idx) => (
                        <LearningRoadmapCard
                            key={`${item.skillName}-${item.progress?.notes || ""}`}
                            item={item}
                            index={idx}
                            busy={busy}
                            onUpdateProgress={onUpdateProgress}
                            onConfirmAcquiredSkill={onConfirmAcquiredSkill}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}

export default LearningRoadmap;
