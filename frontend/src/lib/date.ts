/**
 * Calendar date helpers.
 *
 * Every date string in the app is a plain `YYYY-MM-DD` calendar day. Parsing
 * goes through local noon so that DST shifts and negative UTC offsets cannot
 * move a value onto the neighbouring calendar day.
 *
 * "Today" and "now" follow the server's time zone, because the server decides
 * which tasks belong to which day.
 */

export const APP_TIME_ZONE = "America/Mexico_City";

export function toDateString(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

/** Parse a `YYYY-MM-DD` string as a local Date anchored at noon. */
export function parseDateString(value: string): Date {
    return new Date(value + "T12:00:00");
}

/** Narrow unknown input (search params, form values) to a real calendar date. */
export function isValidDateString(value: unknown): value is string {
    if (typeof value !== "string") return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const d = parseDateString(value);
    if (Number.isNaN(d.getTime())) return false;
    return toDateString(d) === value;
}

export function todayDateString(): string {
    return serverClock().date;
}

/** Minutes since midnight in the server's time zone. */
export function currentMinutes(): number {
    return serverClock().minutes;
}

/** Minutes since midnight for a "HH:MM" clock value. */
export function minutesOfDay(clock: string): number {
    const [hours, minutes] = clock.split(":").map(Number);
    return (hours ?? 0) * 60 + (minutes ?? 0);
}

const serverClockFormat = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
});

function serverClock() {
    const parts = Object.fromEntries(
        serverClockFormat.formatToParts(new Date()).map((part) => [part.type, part.value]),
    );
    return {
        date: `${parts.year}-${parts.month}-${parts.day}`,
        minutes: Number(parts.hour) * 60 + Number(parts.minute),
    };
}

/** "09:05" from a schedule time. */
export function toClock(time: Date): string {
    return `${String(time.getHours()).padStart(2, "0")}:${String(time.getMinutes()).padStart(2, "0")}`;
}

/** "09:05" in the server's time zone, for the moment something happened. */
export function formatClock(moment: Date): string {
    return moment.toLocaleTimeString("es-MX", {
        timeZone: APP_TIME_ZONE,
        hourCycle: "h23",
        hour: "2-digit",
        minute: "2-digit",
    });
}

/** Step a date string by whole days. Negative values step backwards. */
export function addDays(value: string, days: number): string {
    const d = parseDateString(value);
    d.setDate(d.getDate() + days);
    return toDateString(d);
}

/** The same day of another month, or the last day of that month when it is shorter. */
export function shiftMonth(value: string, months: number): string {
    const d = parseDateString(value);
    const lastDay = new Date(d.getFullYear(), d.getMonth() + months + 1, 0).getDate();
    return toDateString(
        new Date(d.getFullYear(), d.getMonth() + months, Math.min(d.getDate(), lastDay)),
    );
}

/** The given number of days, today included. */
export function lastDays(count: number, today = todayDateString()): { from: string; to: string } {
    return { from: addDays(today, 1 - count), to: today };
}

/** The seven days, Monday to Sunday, of the week that holds a date. */
export function weekDays(value: string): string[] {
    const monday = addDays(value, -((parseDateString(value).getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** "Agosto 2026" */
export function formatMonth(value: string): string {
    const d = parseDateString(value);
    const month = d.toLocaleDateString("es-MX", { month: "long" });
    return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${d.getFullYear()}`;
}

/** "jueves, 26 de agosto de 2026" */
export function formatDayLong(value: string): string {
    return parseDateString(value).toLocaleDateString("es-MX", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
    });
}

/** "jue, 26 ago" — for narrow viewports where the long form wraps. */
export function formatDayShort(value: string): string {
    return parseDateString(value).toLocaleDateString("es-MX", {
        weekday: "short",
        day: "2-digit",
        month: "short",
    });
}

/** "26 ago 2026" */
export function formatDate(value: string): string {
    return parseDateString(value).toLocaleDateString("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

/** "jueves, 26 de agosto" */
export function formatDayWithoutYear(value: string): string {
    return parseDateString(value).toLocaleDateString("es-MX", {
        weekday: "long",
        day: "numeric",
        month: "long",
    });
}
