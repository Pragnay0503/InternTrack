import { useState } from "react";

function EditableTagList({
    label,
    items,
    variant = "neutral",
    placeholder = "Add item and press Add...",
    missingMessage = "Not specified in description",
    helperText = "",
    promoteLabel = "Promote to Required",
    onPromote = null,
    onChange
}) {
    const [draft, setDraft] = useState("");

    function handleAdd() {
        const trimmed = draft.trim();
        if (!trimmed) return;

        const exists = items.some(
            item => item.toLowerCase() === trimmed.toLowerCase()
        );
        if (!exists) {
            onChange([...items, trimmed]);
        }
        setDraft("");
    }

    function handleKeyDown(event) {
        if (event.key === "Enter") {
            event.preventDefault();
            handleAdd();
        }
    }

    function handleRemove(target) {
        onChange(items.filter(item => item !== target));
    }

    return (
        <div className="tag-editor-block">
            <div className="tag-editor-head">
                <span className="tag-editor-label">{label}</span>
                {items.length === 0 && (
                    <span className="missing-badge">Missing</span>
                )}
            </div>

            {helperText && <p className="muted-text">{helperText}</p>}

            {items.length === 0 ? (
                <p className="muted-text">{missingMessage}</p>
            ) : (
                <div className="skill-chips">
                    {items.map(item => (
                        <span
                            key={item}
                            className={`skill-chip jd-tag ${variant}`}
                        >
                            <span>{item}</span>
                            {onPromote && (
                                <button
                                    type="button"
                                    className="tag-promote-btn"
                                    title={promoteLabel}
                                    aria-label={`${promoteLabel}: ${item}`}
                                    onClick={() => onPromote(item)}
                                >
                                    ↑ Required
                                </button>
                            )}
                            <button
                                type="button"
                                className="tag-remove-btn"
                                aria-label={`Remove ${item}`}
                                onClick={() => handleRemove(item)}
                            >
                                ×
                            </button>
                        </span>
                    ))}
                </div>
            )}

            <div className="tag-add-row">
                <input
                    type="text"
                    value={draft}
                    placeholder={placeholder}
                    aria-label={label}
                    onChange={e => setDraft(e.target.value)}
                    onKeyDown={handleKeyDown}
                    maxLength={120}
                />
                <button
                    type="button"
                    className="secondary-button"
                    onClick={handleAdd}
                >
                    Add
                </button>
            </div>
        </div>
    );
}

export default EditableTagList;
