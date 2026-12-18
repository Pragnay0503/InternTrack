import { useState } from "react";
import { formatDate } from "../utils/dateUtils";
import StatusHistory from "./StatusHistory";

const statuses = [
    "Applied",
    "Shortlisted",
    "Interview",
    "Selected",
    "Rejected"
];

function ApplicationsList({
    applications,
    filteredApplications,
    search,
    filter,
    loading,
    busy,
    updatingStatusIds = {},
    lastStatusUndo,
    onSearchChange,
    onFilterChange,
    onExportCSV,
    onOpenAdd,
    onEdit,
    onDelete,
    onStatusChange,
    onUndoStatusChange,
    onDismissUndo,
    onAnalyze,
    onAnalyzeJobDescription
}) {
    const [historyAppId, setHistoryAppId] = useState(null);
    const activeHistoryApp = historyAppId
        ? applications.find(app => app._id === historyAppId) || null
        : null;

    return (
        <>
            <div className="page-heading">
                <div>
                    <h1>My Applications</h1>
                    <p>
                        Manage your {applications.length} internship applications.
                    </p>
                </div>

                <div>
                    <button
                        className="secondary-button"
                        onClick={onExportCSV}
                        disabled={
                            applications.length === 0 || loading || busy
                        }
                    >
                        Export All to CSV
                    </button>

                    <button onClick={onOpenAdd} disabled={busy}>
                        + Add Application
                    </button>
                </div>
            </div>

            {/* SEARCH AND FILTERS */}

            <div className="filter-bar">
                <input
                    placeholder="Search company or role..."
                    aria-label="Search applications"
                    value={search}
                    onChange={event => onSearchChange(event.target.value)}
                />

                <select
                    aria-label="Filter by status"
                    value={filter}
                    onChange={event => onFilterChange(event.target.value)}
                >
                    <option value="All">All Statuses</option>
                    {statuses.map(status => (
                        <option key={status} value={status}>
                            {status}
                        </option>
                    ))}
                </select>
            </div>

            {lastStatusUndo && (
                <div className="undo-status-banner" role="status">
                    <span>
                        Updated <strong>{lastStatusUndo.company}</strong> (
                        {lastStatusUndo.previousStatus} →{" "}
                        {lastStatusUndo.newStatus}).
                    </span>
                    <div className="undo-actions">
                        <button
                            type="button"
                            disabled={
                                busy ||
                                Boolean(
                                    updatingStatusIds[
                                        lastStatusUndo.applicationId
                                    ]
                                )
                            }
                            onClick={onUndoStatusChange}
                        >
                            Undo Status Change
                        </button>
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={onDismissUndo}
                        >
                            Dismiss
                        </button>
                    </div>
                </div>
            )}

            {/* LOADING STATE */}

            {loading && <p>Loading applications...</p>}

            {/* EMPTY STATE */}

            {!loading && filteredApplications.length === 0 && (
                <div className="empty-state">
                    <h3>No applications found</h3>
                    <p>Add an application or change your search filters.</p>
                    <button onClick={onOpenAdd} disabled={busy}>
                        + Add Application
                    </button>
                </div>
            )}

            {/* APPLICATION CARDS */}

            <div className="application-grid">
                {filteredApplications.map(application => (
                    <div className="application" key={application._id}>
                        <div className="application-header">
                            <div className="company-avatar">
                                {application.company.charAt(0).toUpperCase()}
                            </div>

                            <div>
                                <h3>{application.company}</h3>
                                <p>{application.role}</p>
                            </div>
                        </div>

                        <span
                            className={
                                "status-tag " +
                                application.status.toLowerCase()
                            }
                        >
                            {application.status}
                        </span>

                        <div className="application-details">
                            <p>
                                <strong>Stipend:</strong> ₹
                                {Number(application.stipend).toLocaleString(
                                    "en-IN"
                                )}
                            </p>

                            <p>
                                <strong>Platform:</strong>{" "}
                                {application.platform || "Other"}
                            </p>

                            <p>
                                <strong>Work Mode:</strong>{" "}
                                {application.workMode || "Not specified"}
                            </p>

                            <p>
                                <strong>Priority:</strong>{" "}
                                {application.priority || "Medium"}
                            </p>

                            <p>
                                <strong>Applied:</strong>{" "}
                                {formatDate(application.appliedDate) ||
                                    "Not specified"}
                            </p>

                            <p>
                                <strong>Deadline:</strong>{" "}
                                {formatDate(application.deadline) ||
                                    "Not specified"}
                            </p>

                            <p>
                                <strong>Last Follow-up:</strong>{" "}
                                {formatDate(application.lastFollowUp) ||
                                    "Not yet"}
                            </p>

                            {application.notes && (
                                <p>
                                    <strong>Notes:</strong>{" "}
                                    {application.notes}
                                </p>
                            )}

                            {application.applicationLink &&
                                /^https?:\/\//i.test(
                                    application.applicationLink
                                ) && (
                                    <a
                                        href={application.applicationLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        View Original Job Posting
                                    </a>
                                )}

                            {application.structuredJobDetails && (
                                <details className="structured-details-preview">
                                    <summary>
                                        Structured Job Details
                                    </summary>
                                    <div className="structured-details-body">
                                        {application.structuredJobDetails
                                            .location && (
                                            <p>
                                                <strong>Location:</strong>{" "}
                                                {
                                                    application
                                                        .structuredJobDetails
                                                        .location
                                                }
                                            </p>
                                        )}
                                        {application.structuredJobDetails
                                            .duration && (
                                            <p>
                                                <strong>Duration:</strong>{" "}
                                                {
                                                    application
                                                        .structuredJobDetails
                                                        .duration
                                                }
                                            </p>
                                        )}
                                        {application.structuredJobDetails
                                            .stipendText && (
                                            <p>
                                                <strong>Stipend Info:</strong>{" "}
                                                {
                                                    application
                                                        .structuredJobDetails
                                                        .stipendText
                                                }
                                            </p>
                                        )}
                                        {application.structuredJobDetails
                                            .minimumCgpaOrPercentage && (
                                            <p>
                                                <strong>Min CGPA/%:</strong>{" "}
                                                {
                                                    application
                                                        .structuredJobDetails
                                                        .minimumCgpaOrPercentage
                                                }
                                            </p>
                                        )}
                                        {application.structuredJobDetails
                                            .requiredTechnicalSkills?.length >
                                            0 && (
                                            <p>
                                                <strong>
                                                    Required Skills:
                                                </strong>{" "}
                                                {application.structuredJobDetails.requiredTechnicalSkills.join(
                                                    ", "
                                                )}
                                            </p>
                                        )}
                                        {application.structuredJobDetails
                                            .preferredTechnicalSkills?.length >
                                            0 && (
                                            <p>
                                                <strong>
                                                    Preferred Skills:
                                                </strong>{" "}
                                                {application.structuredJobDetails.preferredTechnicalSkills.join(
                                                    ", "
                                                )}
                                            </p>
                                        )}
                                        {application.structuredJobDetails
                                            .inferredSkills?.length > 0 && (
                                            <p>
                                                <strong>
                                                    Inferred Skills:
                                                </strong>{" "}
                                                {application.structuredJobDetails.inferredSkills.join(
                                                    ", "
                                                )}
                                            </p>
                                        )}
                                    </div>
                                </details>
                            )}
                        </div>

                        <div className="quick-status-row">
                            <label>
                                <span>Quick Status</span>
                                <select
                                    aria-label={`Quick status for ${application.company}`}
                                    value={application.status}
                                    disabled={
                                        busy ||
                                        Boolean(
                                            updatingStatusIds[application._id]
                                        )
                                    }
                                    onChange={event =>
                                        onStatusChange?.(
                                            application._id,
                                            event.target.value
                                        )
                                    }
                                >
                                    {statuses.map(status => (
                                        <option key={status} value={status}>
                                            {status}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <button
                                type="button"
                                className="secondary-button"
                                disabled={busy}
                                onClick={() => setHistoryAppId(application._id)}
                            >
                                History ({application.statusHistory?.length || 0})
                            </button>
                        </div>

                        <div className="card-actions">
                            <button
                                onClick={() => onEdit(application)}
                                disabled={busy}
                            >
                                Edit
                            </button>

                            <button
                                className="secondary-button"
                                onClick={() => onAnalyze(application._id)}
                                disabled={busy}
                            >
                                Analyze Resume
                            </button>

                            <button
                                className="secondary-button"
                                onClick={() =>
                                    onAnalyzeJobDescription(application._id)
                                }
                                disabled={busy}
                            >
                                JD Analyzer
                            </button>

                            <button
                                className="delete-button"
                                onClick={() => onDelete(application._id)}
                                disabled={busy}
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {activeHistoryApp && (
                <StatusHistory
                    application={activeHistoryApp}
                    onClose={() => setHistoryAppId(null)}
                />
            )}
        </>
    );
}

export default ApplicationsList;
