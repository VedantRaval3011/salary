import type { DayAttendance } from "./types";

/** 5h 30m (330 min). Full day when worked time is this or more. */
export const ADJUSTMENT_DAY_FULL_PRESENT_MIN_MINS = 5 * 60 + 30;

const timeToMinutes = (timeStr: string): number => {
  if (!timeStr || timeStr === "-") return 0;
  const parts = timeStr.split(":").map(Number);
  if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return 0;
  const [hours, minutes] = parts;
  return hours * 60 + (minutes || 0);
};

/**
 * Work minutes for ADJ-P / ADJ-M / ADJ-M/WO-I: workHrs, decimal hours, or in–out span.
 */
export function getAdjustmentDayWorkMinutes(day: DayAttendance): number {
  const workHours = day.attendance.workHrs || 0;
  let workMins = 0;
  if (typeof workHours === "string" && workHours.includes(":")) {
    const [h, m] = workHours.split(":").map(Number);
    workMins = h * 60 + (m || 0);
  } else if (!isNaN(Number(workHours))) {
    workMins = Number(workHours) * 60;
  }
  if (
    workMins === 0 &&
    day.attendance.inTime &&
    day.attendance.outTime &&
    day.attendance.inTime !== "-" &&
    day.attendance.outTime !== "-"
  ) {
    const inM = timeToMinutes(day.attendance.inTime);
    const outM = timeToMinutes(day.attendance.outTime);
    if (outM > inM) workMins = outM - inM;
  }
  return workMins;
}

export function isAdjustmentDayFullPresent(workMins: number): boolean {
  return workMins >= ADJUSTMENT_DAY_FULL_PRESENT_MIN_MINS;
}

export function isAdjustmentDayPartialPresent(workMins: number): boolean {
  return workMins > 0 && workMins < ADJUSTMENT_DAY_FULL_PRESENT_MIN_MINS;
}

const ADJUSTMENT_WORKING_STATUSES = ["ADJ-P", "ADJP", "ADJ-M/WO-I", "ADJ-M"];

/**
 * An adjustment day (ADJ-P, ADJ-M/WO-I, ADJ-M) worked for under 5h30 is a half
 * day. Present After Adjustment already counts it as P/A (0.5), so late must
 * follow the P/A morning / afternoon-shift rule instead of the full-day rule.
 */
export function isAdjustmentHalfDay(status: string, day: DayAttendance): boolean {
  if (!ADJUSTMENT_WORKING_STATUSES.includes((status || "").toUpperCase().trim())) {
    return false;
  }
  return isAdjustmentDayPartialPresent(getAdjustmentDayWorkMinutes(day));
}
