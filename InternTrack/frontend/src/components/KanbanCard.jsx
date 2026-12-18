import { dayNumber, formatDate } from "../utils/dateUtils";

const STAGES = [
    "Applied",
    "Shortlisted",
    "Interview",
    "Selected",
    "Rejected"
];

function KanbanCard({
    application,
    todayDayNumber,
    compatibilityScore,
    isUpdating,
    isDragging,
    busy,
    onDragStart,
    onDragEnd,
    onStatusChange,
    onPriorityChange,
    onEdit,
    onDelete,
    onAnalyzeResume,
    onAnalyzeJobDescription,
    onOpenHistory
}) {
    const deadlineDay = dayNumber(application.deadline);
    const daysRemaining =
        deadlineDay !== null ? deadlineDay - todayDayNumber : null;
    const isActiveStage =
        application.status !== "Selected" && application.status !== "Rejected";
    const isOverdue = isActiveStage && daysRemaining !== null && daysRemaining < 0;
    const isDueSoon =
        isActiveStage &&
        daysRemaining !== null &&
        daysRemaining >= 0 &&
        daysRemaining <= 7;
    const isHighPriority = (application.priority || "Medium") === "High";
    const hasValidLink =
        application.applicationLink &&
        /^https?:\/\//i.test(application.applicationLink);
    const historyCount = Array.isArray(application.statusHistory)
        ? application.statusHistory.length
        : 0;

    return (
        <article
            className={`kanban-card ${isDragging ? "dragging" : ""} ${
                isHighPriority ? "kanban-high-priority" : ""
            } ${isOverdue ? "kanban-overdue" : ""}`}
            draggable={!isUpdating && !busy}
            onDragStart={e => {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", application._id);
                onDragStart(application._id);
            }}
            onDragEnd={onDragEnd}
        >
            <div className="kanban-card-header">
                <div>
                    <h4>{application.company}</h4>
                    <p className="kanban-role">{application.role}</p>
                </div>

                <span
                    className={`priority-pill priority-${(
                        application.priority || "Medium"
                    ).toLowerCase()}`}
                >
                    {application.priority || "Medium"}
                </span>
            </div>

            <div className="kanban-badges-row">
                <span
                    className={
                        "status-tag " + application.status.toLowerCase()
                    }
                >
                    {application.status}
                </span>

                {compatibilityScore !== null &&
                    compatibilityScore !== undefined && (
                        <span
                            className="privacy-pill"
                            title="Overall weighted compatibility from Opportunity Ranking"
                        >
                            Match: {compatibilityScore}%
                        </span>
                    )}

                {isOverdue && (
                    <span className="danger-pill">
                        Overdue ({Math.abs(daysRemaining)}d)
                    </span>
                )}
                {isDueSoon && (
                    <span className="missing-badge">
                        {daysRemaining === 0
                            ? "Due Today"
                            : `Due ${daysRemaining}d`}
                    </span>
                )}
            </div>

            <dl className="kanban-meta-list">
                <div>
                    <dt>Stipend</dt>
                    <dd>
                        {application.stipend > 0
                            ? `₹${Number(application.stipend).toLocaleString(
                                  "en-IN"
                              )}/mo`
                            : "Not specified"}
                    </dd>
                </div>
                <div>
                    <dt>Platform</dt>
                    <dd>{application.platform || "Other"}</dd>
                </div>
                <div>
                    <dt>Work Mode</dt>
                    <dd>{application.workMode || "Not specified"}</dd>
                </div>
                <div>
                    <dt>Applied</dt>
                    <dd>
                        {formatDate(application.appliedDate) || "Not specified"}
                    </dd>
                </div>
                <div>
                    <dt>Deadline</dt>
                    <dd>
                        {formatDate(application.deadline) || "Not specified"}
                    </dd>
                </div>
            </dl>

            {/* QUICK STATUS & PRIORITY CONTROLS (KEYBOARD & MOBILE FRIENDLY) */}
            <div className="kanban-quick-controls">
                <label>
                    <span>Move Stage</span>
                    <select
                        aria-label={`Status for ${application.company} — ${application.role}`}
                        value={application.status}
                        disabled={isUpdating || busy}
                        onChange={e =>
                            onStatusChange(application._id, e.target.value)
                        }
                    >
                        {STAGES.map(stage => (
                            <option key={stage} value={stage}>
                                {stage}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    <span>Priority</span>
                    <select
                        aria-label={`Priority for ${application.company} — ${application.role}`}
                        value={application.priority || "Medium"}
                        disabled={isUpdating || busy}
                        onChange={e =>
                            onPriorityChange(application._id, e.target.value)
                        }
                    >
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                    </select>
                </label>
            </div>

            {isUpdating && (
                <small className="muted-text kanban-saving-note">
                    Updating stage...
                </small>
            )}

            <div className="kanban-card-actions">
                <button
                    type="button"
                    className="secondary-button"
                    disabled={isUpdating || busy}
                    onClick={() => onOpenHistory(application)}
                >
                    History ({historyCount})
                </button>

                <button
                    type="button"
                    className="secondary-button"
                    disabled={isUpdating || busy}
                    onClick={() => onEdit(application)}
                >
                    Edit
                </button>

                <button
                    type="button"
                    className="secondary-button"
                    disabled={isUpdating || busy}
                    onClick={() => onAnalyzeResume(application._id)}
                >
                    Resume
                </button>

                <button
                    type="button"
                    className="secondary-button"
                    disabled={isUpdating || busy}
                    onClick={() => onAnalyzeJobDescription(application._id)}
                >
                    JD
                </button>

                {hasValidLink && (
                    <a
                        href={application.applicationLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="action-link-btn"
                    >
                        Posting
                    </a>
                )}

                <button
                    type="button"
                    className="delete-button"
                    disabled={isUpdating || busy}
                    onClick={() => onDelete(application._id)}
                >
                    Delete
                </button>
            </div>
        </article>
    );
}

export default KanbanCard;
