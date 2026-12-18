import { formatDate } from "../utils/dateUtils";

function formatTimestamp(value) {
    if (!value) return "Unknown time";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Unknown time";
    return date.toLocaleString();
}

function StatusHistory({ application, onClose }) {
    if (!application) return null;

    const history = Array.isArray(application.statusHistory)
        ? [...application.statusHistory].reverse()
        : [];

    return (
        <div
            className="modal-backdrop"
            role="presentation"
            onClick={e => {
                if (e.target === e.currentTarget) {
                    onClose();
                }
            }}
        >
            <div
                className="modal-panel"
                role="dialog"
                aria-modal="true"
                aria-labelledby="status-history-title"
            >
                <div className="modal-head">
                    <div>
                        <h3 id="status-history-title">
                            Recruitment Status History
                        </h3>
                        <p className="muted-text">
                            <strong>{application.company}</strong> —{" "}
                            {application.role}
                        </p>
                    </div>
                    <button
                        type="button"
                        className="secondary-button"
                        onClick={onClose}
                    >
                        Close
                    </button>
                </div>

                <div className="history-overview-row">
                    <span className="muted-text">
                        Applied:{" "}
                        <strong>
                            {formatDate(application.appliedDate) ||
                                "Not specified"}
                        </strong>
                    </span>
                    <span
                        className={
                            "status-tag " + application.status.toLowerCase()
                        }
                    >
                        Current: {application.status}
                    </span>
                </div>

                {history.length === 0 ? (
                    <div className="empty-state compact-empty">
                        <p>
                            No status transitions have been recorded yet. This
                            application is currently{" "}
                            <strong>{application.status}</strong>. Legacy
                            records created without prior transitions do not
                            display fabricated history.
                        </p>
                    </div>
                ) : (
                    <ol className="timeline-list">
                        {history.map((entry, idx) => (
                            <li
                                key={`${entry.changedAt}-${entry.previousStatus}-${entry.newStatus}-${idx}`}
                                className="timeline-item"
                            >
                                <div className="timeline-dot" aria-hidden="true" />
                                <div className="timeline-content">
                                    <div className="timeline-transition">
                                        <span
                                            className={
                                                "status-tag " +
                                                entry.previousStatus.toLowerCase()
                                            }
                                        >
                                            {entry.previousStatus}
                                        </span>
                                        <span aria-hidden="true">→</span>
                                        <span
                                            className={
                                                "status-tag " +
                                                entry.newStatus.toLowerCase()
                                            }
                                        >
                                            {entry.newStatus}
                                        </span>
                                    </div>
                                    <small className="muted-text">
                                        {formatTimestamp(entry.changedAt)}
                                    </small>
                                </div>
                            </li>
                        ))}
                    </ol>
                )}
            </div>
        </div>
    );
}

export default StatusHistory;
