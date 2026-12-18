import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    API_BASE_URL,
    API_ROOT,
    APPLICATIONS_API,
    JOB_DESCRIPTIONS_API,
    OPPORTUNITY_RANKING_API,
    RESUME_ANALYZER_API,
    SKILL_INTELLIGENCE_API,
    apiRequest,
    resolveApiBaseUrl
} from "../src/api/client.js";

describe("API client base URL resolution and error diagnostics", () => {
    it("normalizes VITE_API_URL variants without duplicate /api or /applications prefixes", () => {
        assert.equal(resolveApiBaseUrl(""), "http://localhost:5000");
        assert.equal(resolveApiBaseUrl("http://localhost:5000/"), "http://localhost:5000");
        assert.equal(resolveApiBaseUrl("http://localhost:5000/api"), "http://localhost:5000");
        assert.equal(resolveApiBaseUrl("http://localhost:5000/api/"), "http://localhost:5000");
        assert.equal(
            resolveApiBaseUrl("http://localhost:5000/api/applications"),
            "http://localhost:5000"
        );
        assert.equal(
            resolveApiBaseUrl("http://localhost:5000/api/resume-analyzer/"),
            "http://localhost:5000"
        );
        assert.equal(
            resolveApiBaseUrl("http://localhost:5000/api/job-descriptions"),
            "http://localhost:5000"
        );
        assert.equal(
            resolveApiBaseUrl("http://localhost:5000/api/skill-intelligence/"),
            "http://localhost:5000"
        );
        assert.equal(
            resolveApiBaseUrl("http://localhost:5000/api/opportunity-ranking/"),
            "http://localhost:5000"
        );

        assert.equal(API_BASE_URL, "http://localhost:5000");
        assert.equal(API_ROOT, "http://localhost:5000/api");
        assert.equal(APPLICATIONS_API, "http://localhost:5000/api/applications");
        assert.equal(
            RESUME_ANALYZER_API,
            "http://localhost:5000/api/resume-analyzer"
        );
        assert.equal(
            JOB_DESCRIPTIONS_API,
            "http://localhost:5000/api/job-descriptions"
        );
        assert.equal(
            SKILL_INTELLIGENCE_API,
            "http://localhost:5000/api/skill-intelligence"
        );
        assert.equal(
            OPPORTUNITY_RANKING_API,
            "http://localhost:5000/api/opportunity-ranking"
        );
    });

    it("surfaces URL and method in 404 HTML fallback errors for easier routing diagnosis", async () => {
        const originalFetch = globalThis.fetch;
        globalThis.fetch = async () =>
            new Response(
                "<!DOCTYPE html><html><body><pre>Cannot POST /api/resume-analyzer/analyze</pre></body></html>",
                {
                    status: 404,
                    headers: { "Content-Type": "text/html" }
                }
            );

        try {
            await assert.rejects(
                apiRequest("http://localhost:5000/api/resume-analyzer/analyze", {
                    method: "POST",
                    body: JSON.stringify({})
                }),
                err =>
                    err.status === 404 &&
                    /POST http:\/\/localhost:5000\/api\/resume-analyzer\/analyze/.test(
                        err.message
                    ) &&
                    /Cannot POST \/api\/resume-analyzer\/analyze/.test(
                        err.message
                    )
            );
        } finally {
            globalThis.fetch = originalFetch;
        }
    });
});
