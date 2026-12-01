// Weekly holiday (week-off) day used by all attendance / OT / salary logic.
// Previously this was hard-coded to Saturday ("sa") in many places. It is now
// configurable from the setup page (Step 2) and defaults to Thursday.

export type WeekdayCode = "mo" | "tu" | "we" | "th" | "fr" | "sa" | "su";

export const WEEKDAY_OPTIONS: { code: WeekdayCode; label: string }[] = [
  { code: "mo", label: "Monday" },
  { code: "tu", label: "Tuesday" },
  { code: "we", label: "Wednesday" },
  { code: "th", label: "Thursday" },
  { code: "fr", label: "Friday" },
  { code: "sa", label: "Saturday" },
  { code: "su", label: "Sunday" },
];

// For the moment the weekly holiday is Thursday (was Saturday).
export const DEFAULT_WEEKLY_HOLIDAY: WeekdayCode = "th";

let currentWeeklyHoliday: WeekdayCode = DEFAULT_WEEKLY_HOLIDAY;

export function getWeeklyHoliday(): WeekdayCode {
  return currentWeeklyHoliday;
}

export function setWeeklyHoliday(code: WeekdayCode): void {
  currentWeeklyHoliday = code;
}

export function getWeeklyHolidayLabel(): string {
  return (
    WEEKDAY_OPTIONS.find((o) => o.code === currentWeeklyHoliday)?.label ??
    "Thursday"
  );
}

/**
 * True when the given day name ("Sa", "sat", "Thursday", "th" ...) is the
 * configured weekly holiday. Day names are compared by their first two letters.
 */
export function isWeeklyHolidayDay(dayName?: string | null): boolean {
  const d = (dayName || "").toLowerCase().trim().slice(0, 2);
  return d !== "" && d === currentWeeklyHoliday;
}
