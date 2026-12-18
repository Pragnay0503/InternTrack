const MS_PER_DAY = 86400000;
const CALENDAR_DATE_PATTERN =
    /^(\d{4})-(\d{2})-(\d{2})(?:$|T00:00:00(?:\.000)?Z$)/;

// Format a Date object using local calendar year, month, and day
function formatLocalDate(date) {
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

// Parse YYYY-MM-DD strings into validated numeric parts
function parseDateParts(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const check = new Date(Date.UTC(year, month - 1, day));

    if (
        check.getUTCFullYear() !== year ||
        check.getUTCMonth() !== month - 1 ||
        check.getUTCDate() !== day
    ) {
        return null;
    }

    return { year, month, day };
}

/**
 * Get today's local calendar date as YYYY-MM-DD.
 */
export function getToday() {
    return formatLocalDate(new Date());
}

/**
 * Convert stored database dates or Date values to local YYYY-MM-DD.
 * Plain dates and UTC-midnight ISO dates keep their exact calendar date
 * so negative UTC offsets do not shift them to the previous day.
 */
export function formatDate(value) {
    if (!value) return "";

    if (typeof value === "string") {
        const match = CALENDAR_DATE_PATTERN.exec(value.trim());

        if (match) {
            const candidate = `${match[1]}-${match[2]}-${match[3]}`;
            return parseDateParts(candidate) ? candidate : "";
        }
    }

    const parsed = value instanceof Date ? value : new Date(value);

    if (Number.isNaN(parsed.getTime())) {
        return "";
    }

    return formatLocalDate(parsed);
}

/**
 * Convert a stored date value into a UTC-aligned calendar day index.
 */
export function dayNumber(value) {
    const calendarDate = formatDate(value);
    const parts = parseDateParts(calendarDate);

    if (!parts) return null;

    return Math.floor(
        Date.UTC(parts.year, parts.month - 1, parts.day) / MS_PER_DAY
    );
}

/**
 * Get the calendar day index for today's local date.
 */
export function getTodayDayNumber() {
    return dayNumber(getToday());
}
