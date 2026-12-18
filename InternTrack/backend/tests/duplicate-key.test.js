const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../app");
const ApplicationModel = require("../models/Application");
const { createInMemoryModel } = require("./helpers/memoryStore");

describe("Duplicate-key E11000 handling, intentional non-uniqueness, and safe error sanitization", function() {
    let server;

    afterEach(async function() {
        if (server) {
            await new Promise(resolve => server.close(resolve));
            server = null;
        }
    });

    it("intentionally permits multiple applications for the same company and role", async function() {
        const Application = createInMemoryModel(ApplicationModel);
        const app = createApp({ Application });

        server = await new Promise(resolve => {
            const s = app.listen(0, "127.0.0.1", () => resolve(s));
        });
        const baseUrl = `http://127.0.0.1:${server.address().port}`;

        const first = await fetch(`${baseUrl}/api/applications`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                company: "Acme Corp",
                role: "Software Engineer Intern",
                status: "Applied"
            })
        });
        assert.equal(first.status, 201);

        const second = await fetch(`${baseUrl}/api/applications`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                company: "Acme Corp",
                role: "Software Engineer Intern",
                status: "Applied"
            })
        });
        assert.equal(second.status, 201);
    });

    it("returns 409 Conflict instead of 500 if MongoDB raises an E11000 duplicate-key error", async function() {
        const Application = {
            async create() {
                const err = new Error("E11000 duplicate key error collection");
                err.code = 11000;
                err.keyValue = { profileKey: "default" };
                throw err;
            },
            find() {
                return [];
            }
        };

        const app = createApp({ Application });
        server = await new Promise(resolve => {
            const s = app.listen(0, "127.0.0.1", () => resolve(s));
        });
        const baseUrl = `http://127.0.0.1:${server.address().port}`;

        const res = await fetch(`${baseUrl}/api/applications`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                company: "Test Co",
                role: "Intern"
            })
        });

        assert.equal(res.status, 409);
        const body = await res.json();
        assert.match(body.message, /Duplicate record detected/i);
    });

    it("sanitizes connection strings and environment secrets in 500 server logs and responses", async function() {
        const capturedLogs = [];
        const originalConsoleError = console.error;
        console.error = (...args) => {
            capturedLogs.push(args.join(" "));
        };

        try {
            const Application = {
                async create() {
                    throw new Error(
                        "Failed connecting with mongodb+srv://sampleuser:samplepass@cluster.example.net MONGO_URI=secret"
                    );
                },
                find() {
                    return [];
                }
            };

            const app = createApp({ Application });
            server = await new Promise(resolve => {
                const s = app.listen(0, "127.0.0.1", () => resolve(s));
            });
            const baseUrl = `http://127.0.0.1:${server.address().port}`;

            const res = await fetch(`${baseUrl}/api/applications`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    company: "Test Co",
                    role: "Intern"
                })
            });

            assert.equal(res.status, 500);
            const body = await res.json();
            assert.equal(body.message, "Internal server error");
            assert.ok(!capturedLogs.join("\n").includes("sampleuser:samplepass"));
            assert.ok(!capturedLogs.join("\n").includes("MONGO_URI=secret"));
        } finally {
            console.error = originalConsoleError;
        }
    });
});
