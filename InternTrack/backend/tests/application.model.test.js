const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Application = require("../models/Application");
const ResumeAnalysis = require("../models/ResumeAnalysis");

function createValidPayload(overrides = {}) {
    return {
        company: "Acme Labs",
        role: "Software Engineering Intern",
        ...overrides
    };
}

async function assertValidationError(Model, payload, fieldName, expectedMessage) {
    const doc = new Model(payload);

    await assert.rejects(
        doc.validate(),
        function(error) {
            assert.equal(error.name, "ValidationError");
            assert.ok(
                error.errors[fieldName],
                `Expected validation error for field "${fieldName}"`
            );

            if (expectedMessage) {
                assert.match(
                    error.errors[fieldName].message,
                    expectedMessage
                );
            }

            return true;
        }
    );
}

describe("Application schema validation", function() {
    it("accepts a minimal valid single-user application and applies schema defaults", async function() {
        const application = new Application(createValidPayload({
            company: "  Acme Labs  ",
            role: "  Backend Intern  "
        }));

        await application.validate();

        assert.equal(application.company, "Acme Labs");
        assert.equal(application.role, "Backend Intern");
        assert.equal(application.stipend, 0);
        assert.equal(application.status, "Applied");
        assert.equal(application.platform, "Other");
        assert.equal(application.workMode, "Not specified");
        assert.equal(application.priority, "Medium");
        assert.ok(application.appliedDate instanceof Date);
        assert.equal(application.deadline, null);
        assert.equal(application.lastFollowUp, null);
        assert.equal(application.applicationLink, "");
        assert.equal(application.jobDescription, "");
        assert.equal(application.notes, "");
    });

    it("accepts a fully populated application at field boundaries", async function() {
        const application = new Application(createValidPayload({
            company: "A".repeat(100),
            role: "B".repeat(100),
            stipend: 25000,
            status: "Interview",
            platform: "LinkedIn",
            workMode: "Hybrid",
            priority: "High",
            appliedDate: "2026-12-17",
            deadline: "2026-12-24",
            lastFollowUp: "2026-12-18",
            applicationLink: "https://example.com/careers/intern",
            jobDescription: "J".repeat(20000),
            notes: "N".repeat(2000)
        }));

        await application.validate();
    });

    it("rejects missing, whitespace-only, and over-length company and role", async function() {
        await assertValidationError(
            Application,
            { role: "SWE Intern" },
            "company"
        );
        await assertValidationError(
            Application,
            createValidPayload({ company: "   " }),
            "company"
        );
        await assertValidationError(
            Application,
            createValidPayload({ company: "A".repeat(101) }),
            "company"
        );

        await assertValidationError(
            Application,
            { company: "Acme" },
            "role"
        );
        await assertValidationError(
            Application,
            createValidPayload({ role: "   " }),
            "role"
        );
        await assertValidationError(
            Application,
            createValidPayload({ role: "R".repeat(101) }),
            "role"
        );
    });

    it("enforces non-negative integer stipends", async function() {
        const zeroStipend = new Application(createValidPayload({ stipend: 0 }));
        await zeroStipend.validate();

        await assertValidationError(
            Application,
            createValidPayload({ stipend: -1 }),
            "stipend"
        );
        await assertValidationError(
            Application,
            createValidPayload({ stipend: 1500.5 }),
            "stipend",
            /Stipend must be a whole number/
        );
        await assertValidationError(
            Application,
            createValidPayload({ stipend: null }),
            "stipend"
        );
        await assertValidationError(
            Application,
            createValidPayload({ stipend: "not-a-number" }),
            "stipend"
        );
    });

    it("enforces enum values for status, platform, workMode, and priority", async function() {
        await assertValidationError(
            Application,
            createValidPayload({ status: "Offered" }),
            "status"
        );
        await assertValidationError(
            Application,
            createValidPayload({ platform: "Indeed" }),
            "platform"
        );
        await assertValidationError(
            Application,
            createValidPayload({ workMode: "Field" }),
            "workMode"
        );
        await assertValidationError(
            Application,
            createValidPayload({ priority: "Urgent" }),
            "priority"
        );
    });

    it("validates http/https application links and length limits", async function() {
        const httpApp = new Application(createValidPayload({
            applicationLink: "http://company.example/jobs/1"
        }));
        await httpApp.validate();

        await assertValidationError(
            Application,
            createValidPayload({ applicationLink: "javascript:alert(1)" }),
            "applicationLink",
            /Enter a valid application URL/
        );
        await assertValidationError(
            Application,
            createValidPayload({ applicationLink: "ftp://example.com/job" }),
            "applicationLink",
            /Enter a valid application URL/
        );
        await assertValidationError(
            Application,
            createValidPayload({ applicationLink: "not-a-url" }),
            "applicationLink",
            /Enter a valid application URL/
        );
        await assertValidationError(
            Application,
            createValidPayload({
                applicationLink: "https://example.com/" + "a".repeat(2040)
            }),
            "applicationLink"
        );
    });

    it("rejects over-length notes, jobDescription, and invalid date inputs", async function() {
        await assertValidationError(
            Application,
            createValidPayload({ notes: "N".repeat(2001) }),
            "notes"
        );
        await assertValidationError(
            Application,
            createValidPayload({ jobDescription: "J".repeat(20001) }),
            "jobDescription"
        );
        await assertValidationError(
            Application,
            createValidPayload({ appliedDate: "not-a-date" }),
            "appliedDate"
        );
        await assertValidationError(
            Application,
            createValidPayload({ deadline: "2026-99-99" }),
            "deadline"
        );
    });
});

describe("ResumeAnalysis schema validation", function() {
    it("enforces ResumeAnalysis privacy defaults and score bounds without user ownership", async function() {
        const analysis = new ResumeAnalysis({
            application: new mongoose.Types.ObjectId(),
            applicationSnapshot: { company: "Acme", role: "Intern" },
            sourceType: "pdf",
            jobDescriptionSnapshot: "Looking for React and Node.js developer.",
            skillMatchScore: null,
            documentSimilarityScore: 62
        });

        await analysis.validate();
        assert.equal(analysis.resumeTextSaved, false);
        assert.equal(analysis.resumeText, null);
        assert.equal(analysis.skillMatchScore, null);
        assert.match(analysis.disclaimer, /not ATS scores/i);

        await assertValidationError(
            ResumeAnalysis,
            {
                application: new mongoose.Types.ObjectId(),
                applicationSnapshot: { company: "Acme", role: "Intern" },
                sourceType: "pdf",
                jobDescriptionSnapshot: "Looking for React",
                documentSimilarityScore: 105
            },
            "documentSimilarityScore"
        );
    });
});
