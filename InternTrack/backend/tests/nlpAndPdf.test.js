const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
    extractSkills,
    compareSkillSets
} = require("../services/skillExtractorService");
const { calculateDocumentSimilarity } = require("../services/similarityService");
const { generateRecommendations } = require("../services/recommendationService");
const {
    MAX_PDF_BYTES,
    validateTextBounds,
    extractTextFromPdfBuffer
} = require("../services/pdfExtractionService");
const {
    createTextPdfBuffer,
    createScannedPdfBuffer,
    createEncryptedPdfBuffer
} = require("./helpers/pdfFixtures");

describe("Skill extraction, aliases, duplicates, and false-positive guards", function() {
    it("normalizes skill aliases and removes duplicates", function() {
        const text =
            "Built apps using JS, JavaScript, ES6, Node, Node.js, ReactJS, React.js, Mongo, and k8s.";
        const skills = extractSkills(text);

        assert.deepEqual(
            skills.filter(s => s === "JavaScript").length,
            1
        );
        assert.deepEqual(
            skills.filter(s => s === "Node.js").length,
            1
        );
        assert.deepEqual(
            skills.filter(s => s === "React").length,
            1
        );
        assert.ok(skills.includes("MongoDB"));
        assert.ok(skills.includes("Kubernetes"));
    });

    it("prevents Java from matching JavaScript and handles Node.js vs JS cleanly", function() {
        const jsOnly = extractSkills(
            "Frontend engineer skilled in JavaScript, TypeScript, and Node.js."
        );

        assert.ok(jsOnly.includes("JavaScript"));
        assert.ok(jsOnly.includes("TypeScript"));
        assert.ok(jsOnly.includes("Node.js"));
        assert.ok(!jsOnly.includes("Java"));

        const javaAndJs = extractSkills("Core Java, Spring Boot, and JavaScript.");
        assert.ok(javaAndJs.includes("Java"));
        assert.ok(javaAndJs.includes("JavaScript"));
    });

    it("handles C, C++, C#, R, Go, and .NET accurately without false positives", function() {
        const cppOnly = extractSkills("Systems programming in C++ and Rust.");
        assert.ok(cppOnly.includes("C++"));
        assert.ok(!cppOnly.includes("C"));

        const cSharpOnly = extractSkills("Built web APIs with C# and .NET Core.");
        assert.ok(cSharpOnly.includes("C#"));
        assert.ok(cSharpOnly.includes(".NET"));
        assert.ok(!cSharpOnly.includes("C"));

        const cAndCpp = extractSkills("Proficient in C/C++, Python, and SQL.");
        assert.ok(cAndCpp.includes("C"));
        assert.ok(cAndCpp.includes("C++"));

        const proseTrap = extractSkills(
            "We go to market fast in R&D, use example.net tools, review option c) and React Native apps."
        );
        assert.ok(!proseTrap.includes("Go"));
        assert.ok(!proseTrap.includes("R"));
        assert.ok(!proseTrap.includes(".NET"));
        assert.ok(!proseTrap.includes("C"));
        assert.ok(proseTrap.includes("React Native"));
        assert.ok(!proseTrap.includes("React"));

        const truePositives = extractSkills(
            "Backend services in Go and C, statistical modeling in R, and C#/.NET integrations."
        );
        assert.ok(truePositives.includes("Go"));
        assert.ok(truePositives.includes("C"));
        assert.ok(truePositives.includes("R"));
        assert.ok(truePositives.includes("C#"));
        assert.ok(truePositives.includes(".NET"));
    });

    it("returns null skillMatchScore when job description has no recognized skills", function() {
        const comparison = compareSkillSets(
            "Experienced with React, Node.js, and MongoDB.",
            "Looking for an enthusiastic intern to assist the campus team with daily operations."
        );

        assert.deepEqual(comparison.jobSkills, []);
        assert.equal(comparison.skillMatchScore, null);
    });
});

describe("TF-IDF document similarity and honest recommendations", function() {
    it("scores 100% for identical documents and 0% for completely disjoint documents", function() {
        const doc =
            "Software Engineering Intern building REST APIs with Node.js, Express, MongoDB, and React.";

        assert.equal(calculateDocumentSimilarity(doc, doc), 100);

        const disjointScore = calculateDocumentSimilarity(
            "Culinary baking pastry chef sourdough kitchen oven",
            "Kubernetes terraform golang microservices cloud observability"
        );
        assert.equal(disjointScore, 0);
    });

    it("gives honest missing-skill recommendations without claiming unpossessed skills", function() {
        const recommendations = generateRecommendations({
            resumeText: "Built React web apps and REST APIs with Express.js.",
            jobSkills: ["React", "TypeScript", "Docker"],
            matchedSkills: ["React"],
            missingSkills: ["TypeScript", "Docker"],
            skillMatchScore: 33,
            documentSimilarityScore: 42
        });

        const tsRec = recommendations.find(r => r.title.includes("TypeScript"));
        assert.ok(tsRec);
        assert.match(
            tsRec.message,
            /If you have used TypeScript, show where\. If not, consider learning it\./
        );
    });
});

describe("Text bounds and PDF extraction validation", function() {
    it("rejects empty resume and empty job description text", function() {
        assert.throws(
            () => validateTextBounds("   ", "Resume text", 50000),
            err => err.status === 400
        );
        assert.throws(
            () => validateTextBounds("", "Job description", 20000),
            err => err.status === 400
        );
    });

    it("extracts text from a valid in-memory PDF buffer", async function() {
        const pdf = createTextPdfBuffer(
            "Intern resume: JavaScript React Node.js MongoDB Docker"
        );
        const extracted = await extractTextFromPdfBuffer(pdf);

        assert.match(extracted, /JavaScript/);
        assert.match(extracted, /MongoDB/);
    });

    it("rejects unsupported non-PDF content even with .pdf name", async function() {
        const fakePdf = Buffer.from("Hello, I am plain text pretending to be a PDF.", "utf8");

        await assert.rejects(
            extractTextFromPdfBuffer(fakePdf),
            err => err.status === 400 && /Unsupported file format/i.test(err.message)
        );
    });

    it("rejects malformed PDF files with clear paste guidance", async function() {
        const malformed = Buffer.from("%PDF-1.4\n%%%corrupted-garbage-data%%%", "latin1");

        await assert.rejects(
            extractTextFromPdfBuffer(malformed),
            err =>
                err.status === 400 &&
                /malformed|corrupted/i.test(err.message) &&
                /paste/i.test(err.message)
        );
    });

    it("rejects password-protected PDFs with clear paste guidance", async function() {
        const encrypted = createEncryptedPdfBuffer();

        await assert.rejects(
            extractTextFromPdfBuffer(encrypted),
            err =>
                err.status === 400 &&
                /password-protected|encrypted/i.test(err.message) &&
                /paste/i.test(err.message)
        );
    });

    it("rejects scanned PDFs with no extractable text", async function() {
        const scanned = createScannedPdfBuffer();

        await assert.rejects(
            extractTextFromPdfBuffer(scanned),
            err =>
                err.status === 400 &&
                /No extractable text|scanned/i.test(err.message) &&
                /paste/i.test(err.message)
        );
    });

    it("rejects oversized PDF buffers exceeding 5 MB", async function() {
        const oversized = Buffer.alloc(MAX_PDF_BYTES + 1024, 0x20);
        Buffer.from("%PDF-1.4\n").copy(oversized, 0);

        await assert.rejects(
            extractTextFromPdfBuffer(oversized),
            err => err.status === 413 && /5 MB/i.test(err.message)
        );
    });
});
