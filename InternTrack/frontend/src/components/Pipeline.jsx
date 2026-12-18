import { useEffect, useState } from "react";
import { OPPORTUNITY_RANKING_API, apiRequest } from "../api/client";
import { getTodayDayNumber } from "../utils/dateUtils";
import {
    INITIAL_PIPELINE_FILTERS,
    PIPELINE_STAGES,
    filterPipelineApplications,
    groupApplicationsByStage
} from "../utils/pipelineUtils";
import PipelineFilters from "./PipelineFilters";
import KanbanColumn from "./KanbanColumn";
import StatusHistory from "./StatusHistory";

function Pipeline({
    applications = [],
    loading,
    busy,
    updatingStatusIds = {},
    lastStatusUndo,
    onOpenAdd,
    onStatusChange,
    onUndoStatusChange,
    onDismissUndo,
    onPriorityChange,
    onEdit,
    onDelete,
    onAnalyzeResume,
    onAnalyzeJobDescription
}) {
    const [todayDayNumber] = useState(getTodayDayNumber);
    const [filters, setFilters] = useState(INITIAL_PIPELINE_FILTERS);
    const [draggedId, setDraggedId] = useState(null);
    const [historyAppId, setHistoryAppId] = useState(null);
    const [compatibilityMap, setCompatibilityMap] = useState(() => new Map());

    const applicationsSignature = applications
        .map(
            a =>
                `${a._id}:${a.updatedAt || ""}:${a.status}:${a.priority}:${a.stipend}:${a.workMode}`
        )
        .join("|");

    // Reuse existing Opportunity Ranking API results for optional compatibility badges
    useEffect(() => {
        let cancelled = false;

        apiRequest(`${OPPORTUNITY_RANKING_API}/rankings`)
            .then(data => {
                if (cancelled) return;
                const nextMap = new Map();
                const list = data?.ranking?.rankedOpportunities || [];
                for (const item of list) {
                    if (
                        item.applicationId &&
                        item.overallScore !== null &&
                        item.overallScore !== undefined
                    ) {
                        nextMap.set(
                            String(item.applicationId),
                            item.overallScore
                        );
                    }
                }
                setCompatibilityMap(nextMap);
            })
            .catch(() => {
                if (!cancelled) {
                    setCompatibilityMap(new Map());
                }
            });

        return () => {
            cancelled = true;
        };
    }, [applicationsSignature]);

    const platforms = [
        ...new Set(
            applications.map(app => app.platform || "Other").filter(Boolean)
        )
    ].sort();

    const filteredApplications = filterPipelineApplications(
        applications,
        filters,
        todayDayNumber
    );
    const groupedColumns = groupApplicationsByStage(filteredApplications);

    function handleDropToColumn(targetStage, applicationId) {
        setDraggedId(null);
        const app = applications.find(item => item._id === applicationId);
        if (!app || app.status === targetStage) {
            return;
        }
        onStatusChange(applicationId, targetStage);
    }

    const activeHistoryApp = historyAppId
        ? applications.find(app => app._id === historyAppId) || null
        : null;

    return (
        <div className="pipeline-page">
            <div className="page-heading">
                <div>
                    <h1>Application Pipeline</h1>
                    <p>
                        Drag cards across recruitment stages or use quick status
                        selectors to keep your pipeline and history up to date.
                    </p>
                </div>

                <button type="button" onClick={onOpenAdd} disabled={busy}>
                    + Add Application
                </button>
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
                            aria-label="Dismiss undo notification"
                            onClick={onDismissUndo}
                        >
                            Dismiss
                        </button>
                    </div>
                </div>
            )}

            <PipelineFilters
                filters={filters}
                platforms={platforms}
                totalCount={applications.length}
                filteredCount={filteredApplications.length}
                busy={busy}
                onChange={setFilters}
                onReset={() => setFilters(INITIAL_PIPELINE_FILTERS)}
            />

            {loading ? (
                <div className="analytics-panel loading-panel">
                    <p>Loading recruitment pipeline...</p>
                </div>
            ) : applications.length === 0 ? (
                <div className="empty-state">
                    <h3>Your recruitment pipeline is empty</h3>
                    <p>
                        Add an internship application to start organizing stages
                        and tracking recruitment status history.
                    </p>
                    <button type="button" onClick={onOpenAdd} disabled={busy}>
                        + Add Application
                    </button>
                </div>
            ) : (
                <div
                    className="kanban-board-scroll"
                    role="region"
                    aria-label="Kanban recruitment board"
                >
                    <div className="kanban-board-grid">
                        {PIPELINE_STAGES.map(stage => (
                            <KanbanColumn
                                key={stage}
                                stage={stage}
                                applications={groupedColumns[stage]}
                                todayDayNumber={todayDayNumber}
                                compatibilityMap={compatibilityMap}
                                draggedId={draggedId}
                                updatingStatusIds={updatingStatusIds}
                                busy={busy}
                                onDragStart={setDraggedId}
                                onDragEnd={() => setDraggedId(null)}
                                onDropToColumn={handleDropToColumn}
                                onStatusChange={onStatusChange}
                                onPriorityChange={onPriorityChange}
                                onEdit={onEdit}
                                onDelete={onDelete}
                                onAnalyzeResume={onAnalyzeResume}
                                onAnalyzeJobDescription={
                                    onAnalyzeJobDescription
                                }
                                onOpenHistory={app => setHistoryAppId(app._id)}
                            />
                        ))}
                    </div>
                </div>
            )}

            {activeHistoryApp && (
                <StatusHistory
                    application={activeHistoryApp}
                    onClose={() => setHistoryAppId(null)}
                />
            )}
        </div>
    );
}

export default Pipeline;
