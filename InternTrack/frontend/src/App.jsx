import { useEffect, useState } from "react";
import {
    BrowserRouter,
    Navigate,
    Route,
    Routes,
    useLocation,
    useNavigate
} from "react-router-dom";
import { APPLICATIONS_API, apiRequest } from "./api/client";
import { formatDate, getToday } from "./utils/dateUtils";
import Dashboard from "./components/Dashboard";
import ApplicationsList from "./components/ApplicationsList";
import ApplicationForm from "./components/ApplicationForm";
import ResumeAnalyzer from "./components/ResumeAnalyzer";
import JobDescriptionAnalyzer from "./components/JobDescriptionAnalyzer";
import SkillIntelligence from "./components/SkillIntelligence";
import OpportunityRanking from "./components/OpportunityRanking";
import Pipeline from "./components/Pipeline";

const initialForm = {
    company: "",
    role: "",
    stipend: "",
    status: "Applied",
    platform: "Other",
    workMode: "Not specified",
    priority: "Medium",
    appliedDate: "",
    deadline: "",
    lastFollowUp: "",
    applicationLink: "",
    jobDescription: "",
    notes: ""
};

function WorkspaceApp() {
    const location = useLocation();
    const navigate = useNavigate();

    const [applications, setApplications] = useState([]);
    const [form, setForm] = useState(initialForm);
    const [editingId, setEditingId] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [updatingStatusIds, setUpdatingStatusIds] = useState({});
    const [lastStatusUndo, setLastStatusUndo] = useState(null);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("All");

    // Fetch all applications when the app loads
    useEffect(() => {
        let cancelled = false;

        apiRequest(APPLICATIONS_API)
            .then(data => {
                if (!Array.isArray(data)) {
                    throw new Error("Invalid application data");
                }

                if (!cancelled) {
                    setApplications(data);
                }
            })
            .catch(err => {
                if (!cancelled) {
                    setError(err.message);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, []);

    // Reset scroll position when changing routes
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [location.pathname]);

    function handleChange(event) {
        const { name, value } = event.target;

        setForm(previous => ({
            ...previous,
            [name]: value
        }));
    }

    function resetForm() {
        setForm(initialForm);
        setEditingId(null);
    }

    function openAddForm() {
        resetForm();

        setForm({
            ...initialForm,
            appliedDate: getToday()
        });

        setError("");
        navigate("/applications/new");
    }

    function openApplications() {
        resetForm();
        setError("");
        navigate("/applications");
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");

        if (busy) return;

        const duplicate = applications.some(
            a =>
                a._id !== editingId &&
                a.company.trim().toLowerCase() ===
                    form.company.trim().toLowerCase() &&
                a.role.trim().toLowerCase() === form.role.trim().toLowerCase()
        );

        if (duplicate) {
            const proceed = window.confirm(
                "A similar application already exists. Continue?"
            );

            if (!proceed) return;
        }

        setBusy(true);

        try {
            const data = {
                ...form,
                company: form.company.trim(),
                role: form.role.trim(),
                stipend: Number(form.stipend),
                deadline: form.deadline || null,
                lastFollowUp: form.lastFollowUp || null
            };

            if (!data.appliedDate) {
                delete data.appliedDate;
            }

            const url = editingId
                ? `${APPLICATIONS_API}/${editingId}`
                : APPLICATIONS_API;

            const saved = await apiRequest(url, {
                method: editingId ? "PUT" : "POST",
                body: JSON.stringify(data)
            });

            if (editingId) {
                setApplications(previous =>
                    previous.map(application =>
                        application._id === editingId ? saved : application
                    )
                );
                if (lastStatusUndo?.applicationId === editingId) {
                    setLastStatusUndo(null);
                }
            } else {
                setApplications(previous => [saved, ...previous]);
            }

            resetForm();
            navigate("/applications");
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    function handleEdit(application) {
        setError("");
        setEditingId(application._id);

        setForm({
            company: application.company,
            role: application.role,
            stipend: application.stipend,
            status: application.status,
            platform: application.platform || "Other",
            workMode: application.workMode || "Not specified",
            priority: application.priority || "Medium",
            appliedDate: formatDate(application.appliedDate),
            deadline: formatDate(application.deadline),
            lastFollowUp: formatDate(application.lastFollowUp),
            applicationLink: application.applicationLink || "",
            jobDescription: application.jobDescription || "",
            notes: application.notes || ""
        });

        navigate("/applications/edit");
    }

    async function handleDelete(id) {
        const confirmed = window.confirm(
            "Are you sure you want to delete this application?"
        );

        if (!confirmed) return;

        setError("");
        setBusy(true);

        try {
            await apiRequest(`${APPLICATIONS_API}/${id}`, {
                method: "DELETE"
            });

            setApplications(previous =>
                previous.filter(application => application._id !== id)
            );

            if (editingId === id) {
                resetForm();
            }
            if (lastStatusUndo?.applicationId === id) {
                setLastStatusUndo(null);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function markFollowUp(id) {
        if (busy) return;

        setError("");
        setBusy(true);

        try {
            const updated = await apiRequest(`${APPLICATIONS_API}/${id}`, {
                method: "PUT",
                body: JSON.stringify({
                    lastFollowUp: getToday()
                })
            });

            setApplications(previous =>
                previous.map(application =>
                    application._id === id ? updated : application
                )
            );
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleStatusChange(
        applicationId,
        nextStatus,
        { fromUndo = false, expectedCurrentStatus, expectedUpdatedAt } = {}
    ) {
        if (updatingStatusIds[applicationId]) return;

        const current = applications.find(app => app._id === applicationId);
        if (!current || current.status === nextStatus) return;

        const previousSnapshot = { ...current };
        const expectedStatus = expectedCurrentStatus ?? current.status;

        setError("");
        setUpdatingStatusIds(prev => ({ ...prev, [applicationId]: true }));

        // Optimistic UI move across Kanban columns / status badges
        setApplications(prev =>
            prev.map(app =>
                app._id === applicationId ? { ...app, status: nextStatus } : app
            )
        );

        try {
            const payload = {
                status: nextStatus,
                expectedCurrentStatus: expectedStatus
            };
            if (expectedUpdatedAt) {
                payload.expectedUpdatedAt = expectedUpdatedAt;
            }

            const updated = await apiRequest(
                `${APPLICATIONS_API}/${applicationId}`,
                {
                    method: "PUT",
                    body: JSON.stringify(payload)
                }
            );

            setApplications(prev =>
                prev.map(app => (app._id === applicationId ? updated : app))
            );

            if (fromUndo) {
                setLastStatusUndo(null);
            } else {
                setLastStatusUndo({
                    applicationId,
                    company: updated.company,
                    role: updated.role,
                    previousStatus: previousSnapshot.status,
                    newStatus: updated.status,
                    expectedUpdatedAt: updated.updatedAt
                });
            }
        } catch (err) {
            // Roll back optimistic move cleanly if API update fails
            setApplications(prev =>
                prev.map(app =>
                    app._id === applicationId ? previousSnapshot : app
                )
            );
            if (fromUndo) {
                setLastStatusUndo(null);
            }
            setError(err.message);
        } finally {
            setUpdatingStatusIds(prev => {
                const next = { ...prev };
                delete next[applicationId];
                return next;
            });
        }
    }

    function handleUndoStatusChange() {
        if (!lastStatusUndo) return;
        handleStatusChange(
            lastStatusUndo.applicationId,
            lastStatusUndo.previousStatus,
            {
                fromUndo: true,
                expectedCurrentStatus: lastStatusUndo.newStatus,
                expectedUpdatedAt: lastStatusUndo.expectedUpdatedAt
            }
        );
    }

    async function handleQuickPriorityChange(applicationId, nextPriority) {
        if (updatingStatusIds[applicationId]) return;

        setError("");
        setUpdatingStatusIds(prev => ({ ...prev, [applicationId]: true }));

        try {
            const updated = await apiRequest(
                `${APPLICATIONS_API}/${applicationId}`,
                {
                    method: "PUT",
                    body: JSON.stringify({ priority: nextPriority })
                }
            );

            setApplications(prev =>
                prev.map(app => (app._id === applicationId ? updated : app))
            );
            if (lastStatusUndo?.applicationId === applicationId) {
                setLastStatusUndo(null);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setUpdatingStatusIds(prev => {
                const next = { ...prev };
                delete next[applicationId];
                return next;
            });
        }
    }

    function exportCSV() {
        const fields = [
            "company",
            "role",
            "stipend",
            "status",
            "platform",
            "workMode",
            "priority",
            "appliedDate",
            "deadline",
            "lastFollowUp",
            "applicationLink",
            "notes"
        ];

        const dateFields = ["appliedDate", "deadline", "lastFollowUp"];

        function escapeCSV(value) {
            let text = String(value ?? "");

            // Reduce spreadsheet formula injection risk
            if (/^\s*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) {
                text = "'" + text;
            }

            return '"' + text.replace(/"/g, '""') + '"';
        }

        const rows = applications.map(application =>
            fields
                .map(field => {
                    const value = dateFields.includes(field)
                        ? formatDate(application[field])
                        : application[field];

                    return escapeCSV(value);
                })
                .join(",")
        );

        const csv = [fields.join(","), ...rows].join("\r\n");

        const blob = new Blob(["\uFEFF", csv], {
            type: "text/csv;charset=utf-8;"
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "InternTrack_Applications.csv";

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);
    }

    const filteredApplications = applications.filter(application => {
        const text = (application.company + " " + application.role).toLowerCase();

        return (
            text.includes(search.trim().toLowerCase()) &&
            (filter === "All" || application.status === filter)
        );
    });

    const pathname = location.pathname;
    const breadcrumbLabel = pathname.startsWith("/pipeline")
        ? "Application Pipeline"
        : pathname.startsWith("/opportunity-ranking")
        ? "Opportunity Ranking"
        : pathname.startsWith("/skill-intelligence")
        ? "Skill Intelligence"
        : pathname.startsWith("/job-analyzer")
        ? "Job Description Analyzer"
        : pathname.startsWith("/resume-analyzer")
        ? "Resume Analyzer"
        : pathname.startsWith("/applications/new") ||
          pathname.startsWith("/applications/edit")
        ? "Application Form"
        : pathname.startsWith("/applications")
        ? "Applications"
        : "Dashboard";

    return (
        <div className="app-layout">
            {/* SIDEBAR */}

            <aside className="sidebar">
                <div className="brand">
                    Intern<span>Track</span>
                </div>

                <p className="nav-heading">WORKSPACE</p>

                <nav>
                    <button
                        className={pathname === "/" ? "active" : ""}
                        disabled={busy}
                        onClick={() => {
                            setError("");
                            navigate("/");
                        }}
                    >
                        Dashboard
                    </button>

                    <button
                        className={
                            pathname === "/applications" ? "active" : ""
                        }
                        disabled={busy}
                        onClick={openApplications}
                    >
                        My Applications
                    </button>

                    <button
                        className={
                            pathname.startsWith("/pipeline") ? "active" : ""
                        }
                        disabled={busy}
                        onClick={() => {
                            setError("");
                            navigate("/pipeline");
                        }}
                    >
                        Application Pipeline
                    </button>

                    <button
                        className={
                            pathname === "/applications/new" ||
                            pathname === "/applications/edit"
                                ? "active"
                                : ""
                        }
                        onClick={openAddForm}
                        disabled={busy}
                    >
                        + Add Application
                    </button>

                    <button
                        className={
                            pathname.startsWith("/job-analyzer")
                                ? "active"
                                : ""
                        }
                        disabled={busy}
                        onClick={() => {
                            setError("");
                            navigate("/job-analyzer");
                        }}
                    >
                        Job Description Analyzer
                    </button>

                    <button
                        className={
                            pathname.startsWith("/resume-analyzer")
                                ? "active"
                                : ""
                        }
                        disabled={busy}
                        onClick={() => {
                            setError("");
                            navigate("/resume-analyzer");
                        }}
                    >
                        Resume Analyzer
                    </button>

                    <button
                        className={
                            pathname.startsWith("/skill-intelligence")
                                ? "active"
                                : ""
                        }
                        disabled={busy}
                        onClick={() => {
                            setError("");
                            navigate("/skill-intelligence");
                        }}
                    >
                        Skill Intelligence
                    </button>

                    <button
                        className={
                            pathname.startsWith("/opportunity-ranking")
                                ? "active"
                                : ""
                        }
                        disabled={busy}
                        onClick={() => {
                            setError("");
                            navigate("/opportunity-ranking");
                        }}
                    >
                        Opportunity Ranking
                    </button>
                </nav>

                <div className="sidebar-footer">
                    InternTrack v1.0
                    <p>Manage. Analyze. Grow.</p>
                </div>
            </aside>

            {/* MAIN WORKSPACE */}

            <main className="main-content">
                <header className="topbar">
                    <span>Workspace / {breadcrumbLabel}</span>
                </header>

                <div className="page-content">
                    {error && (
                        <p className="error" role="alert">
                            {error}
                        </p>
                    )}

                    <Routes>
                        <Route
                            path="/"
                            element={
                                <>
                                    <div className="page-heading">
                                        <div>
                                            <h1>My Dashboard</h1>
                                            <p>
                                                Understand your internship
                                                search performance.
                                            </p>
                                        </div>

                                        <button
                                            onClick={openAddForm}
                                            disabled={busy}
                                        >
                                            + Add Application
                                        </button>
                                    </div>

                                    {loading ? (
                                        <p>Loading analytics...</p>
                                    ) : (
                                        <Dashboard
                                            applications={applications}
                                            onMarkFollowUp={markFollowUp}
                                            busy={busy}
                                        />
                                    )}
                                </>
                            }
                        />

                        <Route
                            path="/applications"
                            element={
                                <ApplicationsList
                                    applications={applications}
                                    filteredApplications={filteredApplications}
                                    search={search}
                                    filter={filter}
                                    loading={loading}
                                    busy={busy}
                                    updatingStatusIds={updatingStatusIds}
                                    lastStatusUndo={lastStatusUndo}
                                    onSearchChange={setSearch}
                                    onFilterChange={setFilter}
                                    onExportCSV={exportCSV}
                                    onOpenAdd={openAddForm}
                                    onEdit={handleEdit}
                                    onDelete={handleDelete}
                                    onStatusChange={handleStatusChange}
                                    onUndoStatusChange={handleUndoStatusChange}
                                    onDismissUndo={() =>
                                        setLastStatusUndo(null)
                                    }
                                    onAnalyze={appId =>
                                        navigate(
                                            `/resume-analyzer?applicationId=${encodeURIComponent(
                                                appId
                                            )}`
                                        )
                                    }
                                    onAnalyzeJobDescription={appId =>
                                        navigate("/job-analyzer", {
                                            state: { applicationId: appId }
                                        })
                                    }
                                />
                            }
                        />

                        <Route
                            path="/pipeline"
                            element={
                                <Pipeline
                                    applications={applications}
                                    loading={loading}
                                    busy={busy}
                                    updatingStatusIds={updatingStatusIds}
                                    lastStatusUndo={lastStatusUndo}
                                    onOpenAdd={openAddForm}
                                    onStatusChange={handleStatusChange}
                                    onUndoStatusChange={handleUndoStatusChange}
                                    onDismissUndo={() =>
                                        setLastStatusUndo(null)
                                    }
                                    onPriorityChange={handleQuickPriorityChange}
                                    onEdit={handleEdit}
                                    onDelete={handleDelete}
                                    onAnalyzeResume={appId =>
                                        navigate(
                                            `/resume-analyzer?applicationId=${encodeURIComponent(
                                                appId
                                            )}`
                                        )
                                    }
                                    onAnalyzeJobDescription={appId =>
                                        navigate("/job-analyzer", {
                                            state: { applicationId: appId }
                                        })
                                    }
                                />
                            }
                        />

                        <Route
                            path="/applications/new"
                            element={
                                <ApplicationForm
                                    form={form}
                                    editingId={null}
                                    busy={busy}
                                    loading={loading}
                                    onChange={handleChange}
                                    onSubmit={handleSubmit}
                                    onCancel={openApplications}
                                />
                            }
                        />

                        <Route
                            path="/applications/edit"
                            element={
                                <ApplicationForm
                                    form={form}
                                    editingId={editingId}
                                    busy={busy}
                                    loading={loading}
                                    onChange={handleChange}
                                    onSubmit={handleSubmit}
                                    onCancel={openApplications}
                                />
                            }
                        />

                        <Route
                            path="/job-analyzer"
                            element={
                                <JobDescriptionAnalyzer
                                    applications={applications}
                                    onApplicationCreated={created =>
                                        setApplications(prev => [
                                            created,
                                            ...prev
                                        ])
                                    }
                                    onApplicationUpdated={updated =>
                                        setApplications(prev =>
                                            prev.map(app =>
                                                app._id === updated._id
                                                    ? updated
                                                    : app
                                            )
                                        )
                                    }
                                />
                            }
                        />

                        <Route
                            path="/resume-analyzer"
                            element={
                                <ResumeAnalyzer applications={applications} />
                            }
                        />

                        <Route
                            path="/skill-intelligence"
                            element={
                                <SkillIntelligence
                                    applications={applications}
                                />
                            }
                        />

                        <Route
                            path="/opportunity-ranking"
                            element={
                                <OpportunityRanking
                                    applications={applications}
                                    onEditApplication={handleEdit}
                                    onApplicationUpdated={updated =>
                                        setApplications(prev =>
                                            prev.map(app =>
                                                app._id === updated._id
                                                    ? updated
                                                    : app
                                            )
                                        )
                                    }
                                />
                            }
                        />

                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </div>
            </main>
        </div>
    );
}

function App() {
    return (
        <BrowserRouter>
            <WorkspaceApp />
        </BrowserRouter>
    );
}

export default App;
