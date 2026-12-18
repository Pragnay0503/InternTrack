import { getToday } from "../utils/dateUtils";

const statuses = [
    "Applied",
    "Shortlisted",
    "Interview",
    "Selected",
    "Rejected"
];

const platforms = [
    "LinkedIn",
    "Unstop",
    "Internshala",
    "Company Website",
    "Referral",
    "Other"
];

const workModes = [
    "Remote",
    "Hybrid",
    "On-site",
    "Not specified"
];

const priorities = ["Low", "Medium", "High"];

function ApplicationForm({
    form,
    editingId,
    busy,
    loading,
    onChange,
    onSubmit,
    onCancel
}) {
    const today = getToday();

    return (
        <>
            <div className="page-heading">
                <div>
                    <h1>
                        {editingId ? "Edit Application" : "New Application"}
                    </h1>
                    <p>Manage your internship details.</p>
                </div>
            </div>

            <form
                id="application-form"
                onSubmit={onSubmit}
                className="form-grid"
            >
                <label>
                    Company Name *
                    <input
                        name="company"
                        placeholder="Enter company name"
                        value={form.company}
                        onChange={onChange}
                        maxLength={100}
                        required
                    />
                </label>

                <label>
                    Job Role *
                    <input
                        name="role"
                        placeholder="Enter internship role"
                        value={form.role}
                        onChange={onChange}
                        maxLength={100}
                        required
                    />
                </label>

                <label>
                    Monthly Stipend (₹)
                    <input
                        type="number"
                        name="stipend"
                        placeholder="Enter stipend"
                        value={form.stipend}
                        onChange={onChange}
                        min="0"
                        step="1"
                    />
                </label>

                <label>
                    Application Status
                    <select
                        name="status"
                        value={form.status}
                        onChange={onChange}
                    >
                        {statuses.map(status => (
                            <option key={status} value={status}>
                                {status}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Application Platform
                    <select
                        name="platform"
                        value={form.platform}
                        onChange={onChange}
                    >
                        {platforms.map(platform => (
                            <option key={platform} value={platform}>
                                {platform}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Work Mode
                    <select
                        name="workMode"
                        value={form.workMode}
                        onChange={onChange}
                    >
                        {workModes.map(mode => (
                            <option key={mode} value={mode}>
                                {mode}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Priority
                    <select
                        name="priority"
                        value={form.priority}
                        onChange={onChange}
                    >
                        {priorities.map(priority => (
                            <option key={priority} value={priority}>
                                {priority}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    Application Date
                    <input
                        type="date"
                        name="appliedDate"
                        value={form.appliedDate}
                        onChange={onChange}
                        max={today}
                    />
                </label>

                <label>
                    Assessment / Interview Deadline
                    <input
                        type="date"
                        name="deadline"
                        value={form.deadline}
                        onChange={onChange}
                    />
                </label>

                <label>
                    Last Follow-up Date
                    <input
                        type="date"
                        name="lastFollowUp"
                        value={form.lastFollowUp}
                        onChange={onChange}
                        max={today}
                    />
                </label>

                <label className="full-width">
                    Application Link
                    <input
                        type="url"
                        name="applicationLink"
                        placeholder="https://company.com/careers"
                        value={form.applicationLink}
                        onChange={onChange}
                        maxLength={2048}
                    />
                </label>

                <label className="full-width">
                    Job Description (Optional — used by Resume Analyzer)
                    <textarea
                        name="jobDescription"
                        placeholder="Paste the internship job description or requirements..."
                        value={form.jobDescription}
                        onChange={onChange}
                        maxLength={20000}
                        rows={5}
                    />
                </label>

                <label className="full-width">
                    Additional Notes
                    <textarea
                        name="notes"
                        placeholder="Assessment details, recruiter information, interview notes..."
                        value={form.notes}
                        onChange={onChange}
                        maxLength={2000}
                        rows={4}
                    />
                </label>

                <div className="form-actions full-width">
                    <button type="submit" disabled={busy || loading}>
                        {busy
                            ? "Saving..."
                            : editingId
                            ? "Update Application"
                            : "Save Application"}
                    </button>

                    <button
                        type="button"
                        className="secondary-button"
                        disabled={busy}
                        onClick={onCancel}
                    >
                        Cancel
                    </button>
                </div>
            </form>
        </>
    );
}

export default ApplicationForm;
