import { useState } from "react";
import KanbanCard from "./KanbanCard";

function KanbanColumn({
    stage,
    applications = [],
    todayDayNumber,
    compatibilityMap,
    draggedId,
    updatingStatusIds = {},
    busy,
    onDragStart,
    onDragEnd,
    onDropToColumn,
    onStatusChange,
    onPriorityChange,
    onEdit,
    onDelete,
    onAnalyzeResume,
    onAnalyzeJobDescription,
    onOpenHistory
}) {
    const [isDragOver, setIsDragOver] = useState(false);

    function handleDragOver(event) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        if (!isDragOver) {
            setIsDragOver(true);
        }
    }

    function handleDragLeave(event) {
        if (!event.currentTarget.contains(event.relatedTarget)) {
            setIsDragOver(false);
        }
    }

    function handleDrop(event) {
        event.preventDefault();
        setIsDragOver(false);
        const droppedId =
            event.dataTransfer.getData("text/plain") || draggedId;
        if (droppedId) {
            onDropToColumn(stage, droppedId);
        }
    }

    return (
        <section
            className={`kanban-column kanban-col-${stage.toLowerCase()} ${
                isDragOver ? "drag-over" : ""
            }`}
            aria-label={`${stage} stage column`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
        >
            <div className="kanban-column-head">
                <div className="kanban-column-title">
                    <span
                        className={`stage-dot stage-dot-${stage.toLowerCase()}`}
                        aria-hidden="true"
                    />
                    <h3>{stage}</h3>
                </div>
                <span className="kanban-count-badge">{applications.length}</span>
            </div>

            <div className="kanban-column-body">
                {applications.length === 0 ? (
                    <div className="kanban-empty-column">
                        <p>
                            {isDragOver
                                ? `Drop here to move to ${stage}`
                                : `No applications in ${stage}`}
                        </p>
                    </div>
                ) : (
                    applications.map(app => (
                        <KanbanCard
                            key={app._id}
                            application={app}
                            todayDayNumber={todayDayNumber}
                            compatibilityScore={
                                compatibilityMap.get(String(app._id)) ?? null
                            }
                            isUpdating={Boolean(updatingStatusIds[app._id])}
                            isDragging={draggedId === app._id}
                            busy={busy}
                            onDragStart={onDragStart}
                            onDragEnd={() => {
                                setIsDragOver(false);
                                onDragEnd();
                            }}
                            onStatusChange={onStatusChange}
                            onPriorityChange={onPriorityChange}
                            onEdit={onEdit}
                            onDelete={onDelete}
                            onAnalyzeResume={onAnalyzeResume}
                            onAnalyzeJobDescription={onAnalyzeJobDescription}
                            onOpenHistory={onOpenHistory}
                        />
                    ))
                )}
            </div>
        </section>
    );
}

export default KanbanColumn;
