import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { dayNumber } from "../src/utils/dateUtils.js";
import {
    INITIAL_PIPELINE_FILTERS,
    PIPELINE_STAGES,
    filterPipelineApplications,
    groupApplicationsByStage
} from "../src/utils/pipelineUtils.js";

describe("Pipeline filtering and Kanban grouping", () => {
    const todayDay = dayNumber("2026-12-18");

    const sampleApps = [
        {
            _id: "1",
            company: "Alpha Labs",
            role: "Data Analyst Intern",
            status: "Applied",
            platform: "LinkedIn",
            priority: "High",
            workMode: "Remote",
            deadline: "2026-12-15" // Overdue (-3d)
        },
        {
            _id: "2",
            company: "Beta Tech",
            role: "Frontend Developer Intern",
            status: "Interview",
            platform: "Unstop",
            priority: "Medium",
            workMode: "Hybrid",
            deadline: "2026-12-22" // Due within 7d (+4d)
        },
        {
            _id: "3",
            company: "Gamma Cloud",
            role: "DevOps Intern",
            status: "Selected",
            platform: "Company Website",
            priority: "Low",
            workMode: "On-site",
            deadline: null
        }
    ];

    it("groups applications into all 5 stages preserving empty columns cleanly", () => {
        const grouped = groupApplicationsByStage(sampleApps);
        assert.deepEqual(Object.keys(grouped), PIPELINE_STAGES);
        assert.equal(grouped.Applied.length, 1);
        assert.equal(grouped.Shortlisted.length, 0);
        assert.equal(grouped.Interview.length, 1);
        assert.equal(grouped.Selected.length, 1);
        assert.equal(grouped.Rejected.length, 0);
    });

    it("filters by search, platform, priority, workMode, and deadline without mutating records", () => {
        const snapshot = JSON.stringify(sampleApps);

        const searchResult = filterPipelineApplications(
            sampleApps,
            { ...INITIAL_PIPELINE_FILTERS, search: "beta" },
            todayDay
        );
        assert.equal(searchResult.length, 1);
        assert.equal(searchResult[0].company, "Beta Tech");

        const overdueResult = filterPipelineApplications(
            sampleApps,
            { ...INITIAL_PIPELINE_FILTERS, deadline: "overdue" },
            todayDay
        );
        assert.equal(overdueResult.length, 1);
        assert.equal(overdueResult[0].company, "Alpha Labs");

        const dueSoonResult = filterPipelineApplications(
            sampleApps,
            { ...INITIAL_PIPELINE_FILTERS, deadline: "due_7" },
            todayDay
        );
        assert.equal(dueSoonResult.length, 1);
        assert.equal(dueSoonResult[0].company, "Beta Tech");

        const multiFilter = filterPipelineApplications(
            sampleApps,
            {
                ...INITIAL_PIPELINE_FILTERS,
                platform: "Company Website",
                priority: "Low",
                workMode: "On-site",
                deadline: "none"
            },
            todayDay
        );
        assert.equal(multiFilter.length, 1);
        assert.equal(multiFilter[0].company, "Gamma Cloud");

        assert.equal(JSON.stringify(sampleApps), snapshot);
    });
});
