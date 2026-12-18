import { useState } from "react";

const PROFICIENCY_OPTIONS = [
    "Not specified",
    "Beginner",
    "Intermediate",
    "Advanced"
];

function formatSourceBadge(source) {
    if (source === "resume_import") return "Resume Import";
    if (source === "learning_confirmed") return "Learning Confirmed";
    return "Manual";
}

function SkillProfile({
    profile,
    categories = [],
    resumeCandidates = [],
    prefillImportSkills = [],
    importSourceLabel = "",
    loadingCandidates,
    busy,
    onUpsertSkill,
    onRemoveSkill,
    onLoadCandidates,
    onImportResumeSkills
}) {
    const [skillInput, setSkillInput] = useState("");
    const [categoryInput, setCategoryInput] = useState("Auto");
    const [proficiencyInput, setProficiencyInput] = useState("Not specified");
    const [searchQuery, setSearchQuery] = useState("");
    const [localMessage, setLocalMessage] = useState("");

    const [showImportPanel, setShowImportPanel] = useState(
        () => prefillImportSkills.length > 0
    );

    const confirmedSkills = profile?.skills || [];
    const confirmedSet = new Set(
        confirmedSkills.map(item => item.name.toLowerCase())
    );

    // Merge candidates saved on server with any skills passed directly from Resume Analyzer
    const mergedCandidatesMap = new Map();
    for (const candidate of resumeCandidates) {
        mergedCandidatesMap.set(candidate.name.toLowerCase(), candidate);
    }
    for (const rawName of prefillImportSkills) {
        const cleaned = String(rawName || "").trim();
        if (!cleaned) continue;
        const key = cleaned.toLowerCase();
        if (!mergedCandidatesMap.has(key)) {
            mergedCandidatesMap.set(key, {
                name: cleaned,
                category: "Auto",
                alreadyInProfile: confirmedSet.has(key),
                detectedInCount: 1,
                sources: [importSourceLabel || "Recent Resume Analysis"]
            });
        }
    }
    const allCandidates = [...mergedCandidatesMap.values()].sort((a, b) =>
        a.name.localeCompare(b.name)
    );

    const [selectedImports, setSelectedImports] = useState(() => {
        const initial = {};
        for (const rawName of prefillImportSkills) {
            const key = String(rawName || "").trim().toLowerCase();
            if (key && !confirmedSet.has(key)) {
                initial[key] = true;
            }
        }
        return initial;
    });
    const [importProficiencies, setImportProficiencies] = useState({});

    async function handleAddSubmit(event) {
        event.preventDefault();
        setLocalMessage("");
        const trimmed = skillInput.trim();
        if (!trimmed) return;

        const result = await onUpsertSkill({
            name: trimmed,
            category: categoryInput,
            proficiency: proficiencyInput,
            source: "manual"
        });

        if (result) {
            setSkillInput("");
            setLocalMessage(
                result.alreadyExisted
                    ? `Updated "${result.skill.name}" in your Personal Skill Profile (duplicates prevented).`
                    : `Added "${result.skill.name}" (${result.skill.category}) to your Personal Skill Profile.`
            );
        }
    }

    async function handleOpenImportPanel() {
        const nextOpen = !showImportPanel;
        setShowImportPanel(nextOpen);
        if (nextOpen) {
            await onLoadCandidates();
        }
    }

    function toggleCandidate(nameKey) {
        setSelectedImports(prev => ({
            ...prev,
            [nameKey]: !prev[nameKey]
        }));
    }

    function selectAllNewCandidates() {
        const next = {};
        for (const c of allCandidates) {
            if (!confirmedSet.has(c.name.toLowerCase())) {
                next[c.name.toLowerCase()] = true;
            }
        }
        setSelectedImports(next);
    }

    async function handleConfirmImport() {
        setLocalMessage("");
        const payload = allCandidates
            .filter(
                c =>
                    selectedImports[c.name.toLowerCase()] &&
                    !confirmedSet.has(c.name.toLowerCase())
            )
            .map(c => ({
                name: c.name,
                category: c.category === "Auto" ? undefined : c.category,
                proficiency:
                    importProficiencies[c.name.toLowerCase()] ||
                    "Not specified",
                source: "resume_import"
            }));

        if (payload.length === 0) return;

        const result = await onImportResumeSkills(payload);
        if (result) {
            setSelectedImports({});
            setLocalMessage(
                `Imported ${result.importedCount} confirmed skill${
                    result.importedCount === 1 ? "" : "s"
                } from resume analysis.${
                    result.skippedDuplicates > 0
                        ? ` Skipped ${result.skippedDuplicates} duplicate(s).`
                        : ""
                }`
            );
        }
    }

    const visibleSkills = confirmedSkills.filter(skill => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.trim().toLowerCase();
        return (
            skill.name.toLowerCase().includes(q) ||
            skill.category.toLowerCase().includes(q)
        );
    });

    const selectedImportCount = allCandidates.filter(
        c =>
            selectedImports[c.name.toLowerCase()] &&
            !confirmedSet.has(c.name.toLowerCase())
    ).length;

    return (
        <section className="skill-profile-stack" aria-label="Personal skill profile">
            {localMessage && (
                <p className="success-banner" role="status">
                    {localMessage}
                </p>
            )}

            {/* MANUAL SKILL ENTRY */}
            <form onSubmit={handleAddSubmit} className="analytics-panel skill-add-form">
                <div className="skill-panel-head">
                    <div>
                        <h3>Personal Skill Profile ({confirmedSkills.length})</h3>
                        <p className="muted-text">
                            Aliases like <code>js</code>, <code>nodejs</code>,{" "}
                            <code>k8s</code>, and <code>power bi</code> are
                            automatically normalized. Custom skills not in the
                            dictionary are also supported.
                        </p>
                    </div>
                    <button
                        type="button"
                        className="secondary-button"
                        disabled={busy}
                        onClick={handleOpenImportPanel}
                    >
                        {showImportPanel
                            ? "Hide Resume Import"
                            : "Import Skills from Resume Analysis"}
                    </button>
                </div>

                <div className="profile-add-grid">
                    <label>
                        Skill Name *
                        <input
                            type="text"
                            placeholder="e.g. Python, React, Terraform, Snowflake"
                            value={skillInput}
                            maxLength={80}
                            onChange={e => setSkillInput(e.target.value)}
                            disabled={busy}
                        />
                    </label>

                    <label>
                        Skill Category
                        <select
                            value={categoryInput}
                            onChange={e => setCategoryInput(e.target.value)}
                            disabled={busy}
                        >
                            <option value="Auto">Auto-detect category</option>
                            {categories.map(cat => (
                                <option key={cat} value={cat}>
                                    {cat}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label>
                        Proficiency (Optional)
                        <select
                            value={proficiencyInput}
                            onChange={e => setProficiencyInput(e.target.value)}
                            disabled={busy}
                        >
                            {PROFICIENCY_OPTIONS.map(level => (
                                <option key={level} value={level}>
                                    {level}
                                </option>
                            ))}
                        </select>
                    </label>

                    <div className="profile-add-submit">
                        <button
                            type="submit"
                            disabled={busy || !skillInput.trim()}
                        >
                            Add / Update Skill
                        </button>
                    </div>
                </div>
            </form>

            {/* RESUME IMPORT REVIEW DRAWER */}
            {showImportPanel && (
                <section className="analytics-panel resume-import-panel">
                    <div className="skill-panel-head">
                        <div>
                            <h4>
                                Review Detected Resume Skills Before Importing
                            </h4>
                            <p className="muted-text">
                                Skills detected in a resume do{" "}
                                <strong>not</strong> automatically guarantee
                                proficiency. Select only the skills you want to
                                confirm and optionally assign a proficiency level
                                (defaults to Not specified).
                            </p>
                        </div>
                        <div className="import-bulk-actions">
                            <button
                                type="button"
                                className="secondary-button"
                                disabled={busy || loadingCandidates}
                                onClick={selectAllNewCandidates}
                            >
                                Select All Unadded
                            </button>
                            <button
                                type="button"
                                className="secondary-button"
                                disabled={busy}
                                onClick={() => setSelectedImports({})}
                            >
                                Clear Selection
                            </button>
                        </div>
                    </div>

                    {loadingCandidates ? (
                        <p className="muted-text">
                            Loading detected skills from saved resume analyses...
                        </p>
                    ) : allCandidates.length === 0 ? (
                        <p className="muted-text">
                            No saved resume analyses with detected skills found
                            yet. Analyze a resume first in Resume Analyzer.
                        </p>
                    ) : (
                        <>
                            <div className="import-candidates-grid">
                                {allCandidates.map(candidate => {
                                    const key = candidate.name.toLowerCase();
                                    const inProfile = confirmedSet.has(key);
                                    const checked = Boolean(selectedImports[key]);

                                    return (
                                        <div
                                            key={candidate.name}
                                            className={`import-candidate-row ${
                                                inProfile
                                                    ? "already-confirmed"
                                                    : ""
                                            }`}
                                        >
                                            <label className="checkbox-row import-check-label">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    disabled={busy || inProfile}
                                                    onChange={() =>
                                                        toggleCandidate(key)
                                                    }
                                                />
                                                <div>
                                                    <strong>
                                                        {candidate.name}
                                                    </strong>
                                                    <small className="muted-text display-block">
                                                        {candidate.sources?.[0] ||
                                                            "Saved Resume Analysis"}
                                                    </small>
                                                </div>
                                            </label>

                                            {inProfile ? (
                                                <span className="privacy-pill">
                                                    Already in Profile
                                                </span>
                                            ) : (
                                                <select
                                                    aria-label={`Proficiency for imported ${candidate.name}`}
                                                    value={
                                                        importProficiencies[
                                                            key
                                                        ] || "Not specified"
                                                    }
                                                    disabled={busy || !checked}
                                                    onChange={e =>
                                                        setImportProficiencies(
                                                            prev => ({
                                                                ...prev,
                                                                [key]:
                                                                    e.target
                                                                        .value
                                                            })
                                                        )
                                                    }
                                                >
                                                    {PROFICIENCY_OPTIONS.map(
                                                        level => (
                                                            <option
                                                                key={level}
                                                                value={level}
                                                            >
                                                                {level}
                                                            </option>
                                                        )
                                                    )}
                                                </select>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="form-actions">
                                <button
                                    type="button"
                                    disabled={
                                        busy || selectedImportCount === 0
                                    }
                                    onClick={handleConfirmImport}
                                >
                                    Confirm Import ({selectedImportCount}{" "}
                                    Selected)
                                </button>
                            </div>
                        </>
                    )}
                </section>
            )}

            {/* CONFIRMED SKILLS LIST */}
            <section className="analytics-panel">
                <div className="skill-panel-head">
                    <h3>Confirmed Skills ({confirmedSkills.length})</h3>
                    <input
                        type="search"
                        className="profile-search-input"
                        placeholder="Search your skills or categories..."
                        aria-label="Search confirmed skills"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                    />
                </div>

                {confirmedSkills.length === 0 ? (
                    <div className="empty-state compact-empty">
                        <h4>No personal skills added yet</h4>
                        <p>
                            Add your confirmed skills manually above or review
                            and import detected skills from a saved Resume
                            Compatibility Analysis to calculate skill coverage.
                        </p>
                    </div>
                ) : visibleSkills.length === 0 ? (
                    <p className="muted-text">
                        No confirmed skills match "{searchQuery}".
                    </p>
                ) : (
                    <div className="confirmed-skills-grid">
                        {visibleSkills.map(skill => (
                            <div
                                key={skill.name}
                                className="confirmed-skill-card"
                            >
                                <div className="confirmed-skill-top">
                                    <div>
                                        <strong>{skill.name}</strong>
                                        <div className="gap-meta-line">
                                            <span className="category-pill">
                                                {skill.category}
                                            </span>
                                            <span className="source-pill">
                                                {formatSourceBadge(
                                                    skill.source
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        className="tag-remove-btn profile-remove-btn"
                                        aria-label={`Remove ${skill.name}`}
                                        disabled={busy}
                                        onClick={() =>
                                            onRemoveSkill(skill.name)
                                        }
                                    >
                                        ×
                                    </button>
                                </div>

                                <label className="proficiency-inline-label">
                                    <span>Proficiency</span>
                                    <select
                                        aria-label={`Proficiency for ${skill.name}`}
                                        value={
                                            skill.proficiency ||
                                            "Not specified"
                                        }
                                        disabled={busy}
                                        onChange={e =>
                                            onUpsertSkill({
                                                name: skill.name,
                                                category: skill.category,
                                                proficiency: e.target.value
                                            })
                                        }
                                    >
                                        {PROFICIENCY_OPTIONS.map(level => (
                                            <option key={level} value={level}>
                                                {level}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </section>
    );
}

export default SkillProfile;
