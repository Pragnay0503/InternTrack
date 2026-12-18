export function resolveApiBaseUrl(rawUrl) {
    const cleaned = String(rawUrl || "").trim().replace(/\/+$/, "");

    if (!cleaned) {
        return "http://localhost:5000";
    }

    // Normalize common suffixes so endpoints never duplicate /api or /applications
    if (cleaned.endsWith("/api/applications")) {
        return cleaned.slice(0, -"/api/applications".length) || "http://localhost:5000";
    }

    if (cleaned.endsWith("/api/resume-analyzer")) {
        return cleaned.slice(0, -"/api/resume-analyzer".length) || "http://localhost:5000";
    }

    if (cleaned.endsWith("/api/job-descriptions")) {
        return cleaned.slice(0, -"/api/job-descriptions".length) || "http://localhost:5000";
    }

    if (cleaned.endsWith("/api/skill-intelligence")) {
        return cleaned.slice(0, -"/api/skill-intelligence".length) || "http://localhost:5000";
    }

    if (cleaned.endsWith("/api/opportunity-ranking")) {
        return cleaned.slice(0, -"/api/opportunity-ranking".length) || "http://localhost:5000";
    }

    if (cleaned.endsWith("/api")) {
        return cleaned.slice(0, -"/api".length) || "http://localhost:5000";
    }

    return cleaned;
}

export const API_BASE_URL = resolveApiBaseUrl(import.meta.env?.VITE_API_URL);
export const API_ROOT = `${API_BASE_URL}/api`;
export const APPLICATIONS_API = `${API_ROOT}/applications`;
export const RESUME_ANALYZER_API = `${API_ROOT}/resume-analyzer`;
export const JOB_DESCRIPTIONS_API = `${API_ROOT}/job-descriptions`;
export const SKILL_INTELLIGENCE_API = `${API_ROOT}/skill-intelligence`;
export const OPPORTUNITY_RANKING_API = `${API_ROOT}/opportunity-ranking`;

function extractTextSnippet(rawText) {
    const preMatch = /<pre>([\s\S]*?)<\/pre>/i.exec(rawText);
    const candidate = preMatch ? preMatch[1] : rawText;
    return candidate.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
}

export async function apiRequest(url, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = new Headers(options.headers || {});

    if (
        options.body &&
        !(options.body instanceof FormData) &&
        !headers.has("Content-Type")
    ) {
        headers.set("Content-Type", "application/json");
    }

    let response;
    try {
        response = await fetch(url, {
            ...options,
            headers
        });
    } catch {
        const networkError = new Error(
            `Cannot reach backend API at ${method} ${url}. Verify that the InternTrack backend server is running.`
        );
        networkError.status = 0;
        throw networkError;
    }

    const rawText = await response.text().catch(() => "");
    let data = null;

    if (rawText) {
        try {
            data = JSON.parse(rawText);
        } catch {
            data = null;
        }
    }

    if (!response.ok) {
        let message = data?.message;

        if (!message) {
            const snippet = extractTextSnippet(rawText);
            if (response.status === 404) {
                message = `API route not found (404) for ${method} ${url}${
                    snippet ? ` (${snippet})` : ""
                }. Verify VITE_API_URL and confirm the latest backend server is running.`;
            } else {
                message = `Request failed (${response.status}) for ${method} ${url}${
                    snippet ? `: ${snippet}` : ""
                }`;
            }
        }

        const error = new Error(message);
        error.status = response.status;
        error.url = url;
        throw error;
    }

    if (data === null) {
        throw new Error(`Invalid JSON server response from ${method} ${url}`);
    }

    return data;
}
