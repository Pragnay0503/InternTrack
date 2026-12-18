import { dayNumber } from "./dateUtils.js";

export const PIPELINE_STAGES = [
    "Applied",
    "Shortlisted",
    "Interview",
    "Selected",
    "Rejected"
];

export const INITIAL_PIPELINE_FILTERS = {
    search: "",
    platform: "All",
    priority: "All",
    workMode: "All",
    deadline: "All"
};

export function matchesDeadlineFilter(app, deadlineFilter, todayDay) {
    if (!deadlineFilter || deadlineFilter === "All") return true;
    const deadlineDay = dayNumber(app.deadline);

    if (deadlineFilter === "none") return deadlineDay === null;
    if (deadlineDay === null) return false;

    const diff = deadlineDay - todayDay;
    if (deadlineFilter === "overdue") return diff < 0;
    if (deadlineFilter === "due_7") return diff >= 0 && diff <= 7;
    if (deadlineFilter === "upcoming") return diff > 7;
    return true;
}

export function filterPipelineApplications(
    applications = [],
    filters = INITIAL_PIPELINE_FILTERS,
    todayDay = 0
) {
    const searchTerm = String(filters.search || "").trim().toLowerCase();

    return applications.filter(app => {
        if (searchTerm) {
            const text = `${app.company || ""} ${app.role || ""}`.toLowerCase();
            if (!text.includes(searchTerm)) return false;
        }

        if (
            filters.platform &&
            filters.platform !== "All" &&
            (app.platform || "Other") !== filters.platform
        ) {
            return false;
        }

        if (
            filters.priority &&
            filters.priority !== "All" &&
            (app.priority || "Medium") !== filters.priority
        ) {
            return false;
        }

        if (
            filters.workMode &&
            filters.workMode !== "All" &&
            (app.workMode || "Not specified") !== filters.workMode
        ) {
            return false;
        }

        if (!matchesDeadlineFilter(app, filters.deadline, todayDay)) {
            return false;
        }

        return true;
    });
}

export function groupApplicationsByStage(applications = []) {
    const grouped = {};
    for (const stage of PIPELINE_STAGES) {
        grouped[stage] = [];
    }

    for (const app of applications) {
        if (grouped[app.status]) {
            grouped[app.status].push(app);
        }
    }

    return grouped;
}
