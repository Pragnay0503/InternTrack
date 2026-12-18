import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    dayNumber,
    formatDate,
    getToday,
    getTodayDayNumber
} from "../src/utils/dateUtils.js";

describe("dateUtils calendar date handling", () => {
    it("preserves plain YYYY-MM-DD and UTC-midnight ISO dates without timezone drift", () => {
        assert.equal(formatDate("2026-12-17"), "2026-12-17");
        assert.equal(formatDate("2026-12-17T00:00:00.000Z"), "2026-12-17");
        assert.equal(formatDate("2026-12-17T00:00:00Z"), "2026-12-17");
    });

    it("converts non-midnight timestamps using local calendar components", () => {
        const timestamp = "2026-12-17T19:30:00.000Z";
        const parsed = new Date(timestamp);
        const expected = [
            parsed.getFullYear(),
            String(parsed.getMonth() + 1).padStart(2, "0"),
            String(parsed.getDate()).padStart(2, "0")
        ].join("-");

        assert.equal(formatDate(timestamp), expected);
        assert.equal(dayNumber(timestamp), dayNumber(expected));
    });

    it("handles empty and invalid date values safely", () => {
        assert.equal(formatDate(""), "");
        assert.equal(formatDate(null), "");
        assert.equal(formatDate(undefined), "");
        assert.equal(formatDate("2026-02-30"), "");
        assert.equal(formatDate("not-a-date"), "");

        assert.equal(dayNumber(""), null);
        assert.equal(dayNumber(null), null);
        assert.equal(dayNumber("2026-02-30"), null);
    });

    it("computes consecutive integer day numbers across calendar boundaries", () => {
        assert.equal(
            dayNumber("2026-03-01T00:00:00.000Z") -
                dayNumber("2026-02-28T00:00:00.000Z"),
            1
        );
        assert.equal(
            dayNumber("2027-01-01") - dayNumber("2026-12-31"),
            1
        );
        assert.equal(getTodayDayNumber(), dayNumber(getToday()));
    });
});
