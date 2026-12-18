import { useState } from "react";

const WEIGHT_FIELDS = [
    {
        key: "requiredSkills",
        label: "Required Skill Compatibility",
        hint: "Explicitly required technical skills vs. your Personal Skill Profile"
    },
    {
        key: "preferredSkills",
        label: "Preferred Skill Compatibility",
        hint: "Nice-to-have technical skills listed in job descriptions"
    },
    {
        key: "stipend",
        label: "Monthly Stipend",
        hint: "Guaranteed monthly stipend divided by your desired monthly stipend"
    },
    {
        key: "roleRelevance",
        label: "Career Role Relevance",
        hint: "Normalized title & keyword group alignment with your target roles"
    },
    {
        key: "workMode",
        label: "Work Mode Preference",
        hint: "Alignment with Remote, Hybrid, or On-site preferences"
    },
    {
        key: "location",
        label: "Location Preference",
        hint: "City match, remote flexibility, and willingness to relocate"
    }
];

const WORK_MODE_OPTIONS = ["Remote", "Hybrid", "On-site"];

function RankingPreferences({
    preferences,
    defaultWeights,
    busy,
    onSavePreferences,
    onResetPreferences
}) {
    const [weights, setWeights] = useState(
        () => preferences?.weights || defaultWeights
    );
    const [targetRolesInput, setTargetRolesInput] = useState(() =>
        (preferences?.targetRoles || []).join(", ")
    );
    const [preferredWorkModes, setPreferredWorkModes] = useState(
        () => preferences?.preferredWorkModes || []
    );
    const [preferredCitiesInput, setPreferredCitiesInput] = useState(() =>
        (preferences?.preferredCities || []).join(", ")
    );
    const [willingToRelocate, setWillingToRelocate] = useState(() =>
        preferences?.willingToRelocate === undefined
            ? true
            : Boolean(preferences.willingToRelocate)
    );
    const [preferredCurrency, setPreferredCurrency] = useState(
        () => preferences?.preferredCurrency || "₹"
    );
    const [minAcceptableStipend, setMinAcceptableStipend] = useState(() =>
        preferences?.minAcceptableStipend !== null &&
        preferences?.minAcceptableStipend !== undefined
            ? String(preferences.minAcceptableStipend)
            : ""
    );
    const [desiredStipend, setDesiredStipend] = useState(() =>
        preferences?.desiredStipend !== null &&
        preferences?.desiredStipend !== undefined
            ? String(preferences.desiredStipend)
            : ""
    );
    const [includeRejected, setIncludeRejected] = useState(() =>
        Boolean(preferences?.includeRejected)
    );
    const [includeSelected, setIncludeSelected] = useState(() =>
        preferences?.includeSelected === undefined
            ? true
            : Boolean(preferences.includeSelected)
    );
    const [excludeBelowMinStipend, setExcludeBelowMinStipend] = useState(() =>
        Boolean(preferences?.excludeBelowMinStipend)
    );

    const rawWeightSum = Object.values(weights).reduce(
        (sum, val) => sum + (Number(val) || 0),
        0
    );

    function normalizedPreview(key) {
        if (rawWeightSum <= 0) return 0;
        return Math.round(((Number(weights[key]) || 0) / rawWeightSum) * 1000) / 10;
    }

    function handleWeightChange(key, rawValue) {
        const clamped = Math.max(0, Math.min(100, Number(rawValue) || 0));
        setWeights(prev => ({
            ...prev,
            [key]: clamped
        }));
    }

    function toggleWorkMode(mode) {
        setPreferredWorkModes(prev =>
            prev.includes(mode)
                ? prev.filter(item => item !== mode)
                : [...prev, mode]
        );
    }

    function handleSubmit(event) {
        event.preventDefault();
        const targetRoles = targetRolesInput
            .split(",")
            .map(s => s.trim())
            .filter(Boolean);
        const preferredCities = preferredCitiesInput
            .split(",")
            .map(s => s.trim())
            .filter(Boolean);

        onSavePreferences({
            weights,
            targetRoles,
            preferredWorkModes,
            preferredCities,
            willingToRelocate,
            preferredCurrency,
            minAcceptableStipend:
                minAcceptableStipend.trim() === ""
                    ? null
                    : Number(minAcceptableStipend),
            desiredStipend:
                desiredStipend.trim() === "" ? null : Number(desiredStipend),
            includeRejected,
            includeSelected,
            excludeBelowMinStipend
        });
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="analytics-panel preferences-form"
            aria-label="Ranking preferences and weights"
        >
            <div className="skill-panel-head">
                <div>
                    <h3>Ranking Weights & Student Preferences</h3>
                    <p className="muted-text">
                        Customize how much each factor influences Overall Score.
                        Weights automatically normalize to 100% during scoring.
                    </p>
                </div>

                <div className="ranking-pref-actions">
                    <button
                        type="button"
                        className="secondary-button"
                        disabled={busy}
                        onClick={onResetPreferences}
                    >
                        Reset to Defaults
                    </button>
                    <button type="submit" disabled={busy}>
                        {busy ? "Saving..." : "Save Preferences & Recalculate"}
                    </button>
                </div>
            </div>

            {rawWeightSum <= 0 && (
                <p className="info-banner" role="alert">
                    All weights are currently set to 0%. Opportunities will show
                    Insufficient Data until at least one factor weight is above
                    zero.
                </p>
            )}

            {/* WEIGHT SLIDERS */}
            <div className="weights-grid">
                {WEIGHT_FIELDS.map(field => (
                    <div key={field.key} className="weight-control-card">
                        <div className="weight-card-head">
                            <label htmlFor={`weight-${field.key}`}>
                                <strong>{field.label}</strong>
                            </label>
                            <span className="privacy-pill">
                                Raw: {weights[field.key]} → Normalized:{" "}
                                {normalizedPreview(field.key)}%
                            </span>
                        </div>
                        <small className="muted-text">{field.hint}</small>
                        <div className="weight-input-row">
                            <input
                                id={`weight-${field.key}`}
                                type="range"
                                min="0"
                                max="100"
                                value={weights[field.key]}
                                disabled={busy}
                                onChange={e =>
                                    handleWeightChange(
                                        field.key,
                                        e.target.value
                                    )
                                }
                            />
                            <input
                                type="number"
                                aria-label={`${field.label} numeric weight`}
                                min="0"
                                max="100"
                                value={weights[field.key]}
                                disabled={busy}
                                onChange={e =>
                                    handleWeightChange(
                                        field.key,
                                        e.target.value
                                    )
                                }
                            />
                        </div>
                    </div>
                ))}
            </div>

            {/* ROLE, STIPEND, WORK MODE, AND LOCATION SETTINGS */}
            <div className="pref-fields-grid">
                <label>
                    Target Internship Roles (comma-separated)
                    <input
                        type="text"
                        placeholder="e.g. Data Analyst, Business Intelligence"
                        value={targetRolesInput}
                        disabled={busy}
                        onChange={e => setTargetRolesInput(e.target.value)}
                    />
                    <small className="muted-text">
                        Synced with your Skill Intelligence Target Role to avoid
                        conflicting preferences.
                    </small>
                </label>

                <label>
                    Preferred Cities (comma-separated)
                    <input
                        type="text"
                        placeholder="e.g. Bengaluru, Hyderabad, Pune"
                        value={preferredCitiesInput}
                        disabled={busy}
                        onChange={e => setPreferredCitiesInput(e.target.value)}
                    />
                </label>

                <label>
                    Desired Monthly Stipend
                    <div className="stipend-currency-row">
                        <select
                            aria-label="Preferred currency"
                            value={preferredCurrency}
                            disabled={busy}
                            onChange={e => setPreferredCurrency(e.target.value)}
                        >
                            <option value="₹">₹ (INR)</option>
                            <option value="$">$ (USD)</option>
                            <option value="€">€ (EUR)</option>
                        </select>
                        <input
                            type="number"
                            min="0"
                            placeholder="e.g. 25000"
                            value={desiredStipend}
                            disabled={busy}
                            onChange={e => setDesiredStipend(e.target.value)}
                        />
                    </div>
                </label>

                <label>
                    Minimum Acceptable Monthly Stipend
                    <input
                        type="number"
                        min="0"
                        placeholder="e.g. 15000 (flags offers below this)"
                        value={minAcceptableStipend}
                        disabled={busy}
                        onChange={e => setMinAcceptableStipend(e.target.value)}
                    />
                </label>
            </div>

            <div className="pref-toggles-section">
                <div>
                    <span className="focus-sublabel">Preferred Work Modes</span>
                    <div className="priority-apps-chips">
                        {WORK_MODE_OPTIONS.map(mode => {
                            const checked = preferredWorkModes.includes(mode);
                            return (
                                <label
                                    key={mode}
                                    className={`priority-app-chip ${
                                        checked ? "selected" : ""
                                    }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        disabled={busy}
                                        onChange={() => toggleWorkMode(mode)}
                                    />
                                    <span>{mode}</span>
                                </label>
                            );
                        })}
                    </div>
                </div>

                <div className="pref-checkboxes-col">
                    <label className="checkbox-row">
                        <input
                            type="checkbox"
                            checked={willingToRelocate}
                            disabled={busy}
                            onChange={e =>
                                setWillingToRelocate(e.target.checked)
                            }
                        />
                        <span>
                            Willing to relocate for non-preferred cities (scores
                            50% instead of 0%)
                        </span>
                    </label>

                    <label className="checkbox-row">
                        <input
                            type="checkbox"
                            checked={excludeBelowMinStipend}
                            disabled={busy}
                            onChange={e =>
                                setExcludeBelowMinStipend(e.target.checked)
                            }
                        />
                        <span>
                            Exclude opportunities confirmed below minimum
                            acceptable stipend
                        </span>
                    </label>

                    <label className="checkbox-row">
                        <input
                            type="checkbox"
                            checked={includeRejected}
                            disabled={busy}
                            onChange={e => setIncludeRejected(e.target.checked)}
                        />
                        <span>Include Rejected applications in ranking</span>
                    </label>

                    <label className="checkbox-row">
                        <input
                            type="checkbox"
                            checked={includeSelected}
                            disabled={busy}
                            onChange={e => setIncludeSelected(e.target.checked)}
                        />
                        <span>Include Selected applications in ranking</span>
                    </label>
                </div>
            </div>
        </form>
    );
}

export default RankingPreferences;
