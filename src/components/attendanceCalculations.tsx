import { EmployeeData } from "@/lib/types";
import { getPermissibleLateMinutes } from "@/lib/unifiedCalculations";
import {
  getAdjustmentDayWorkMinutes,
  isAdjustmentDayPartialPresent,
} from "@/lib/adjPresentMinutes";

// --------------------
// Utility helpers
// --------------------
const timeToMinutes = (timeStr: string): number => {
  if (!timeStr || timeStr === "-") return 0;
  const parts = timeStr.split(":").map(Number);
  if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return 0;
  const [hours, minutes] = parts;
  return hours * 60 + (minutes || 0);
};

const getIsStaff = (emp: EmployeeData): boolean => {
  const inStr = `${emp.companyName ?? ""} ${emp.department ?? ""}`.toLowerCase();
  if (inStr.includes("c cash")) return false;
  if (inStr.includes("worker")) return false;
  if (inStr.includes("staff")) return true;
  return true; // Default to staff
};

// --------------------
// Shared core logic
// --------------------
export function calculateTotalDeductionMinutes(
  employee: EmployeeData,
  options?: {
    includeBreaks?: boolean;       // true → include breakExcessMinutes if available
    breakExcessMinutes?: number;   // pass manually if you already calculated it
  }
) {
  const STANDARD_START_MINUTES = 8 * 60 + 30;     // 8:30 AM
  const EVENING_SHIFT_START_MINUTES = 13 * 60 + 15; // 1:15 PM
  const MORNING_EVENING_CUTOFF_MINUTES = 10 * 60; // 10 AM cutoff
  const permissibleLateMins = getPermissibleLateMinutes(employee.companyName);
  const STAFF_RELAXATION_MINUTES = 4 * 60;

  const isStaff = getIsStaff(employee);

  let lateMinsTotal = 0;
  let earlyDepartureTotalMinutes = 0;
  let lessThan4HrMins = 0;

  // ---------- Per-day evaluation ----------
  employee.days?.forEach((day) => {
    const status = (day.attendance.status || "").toUpperCase();
    const inTime = day.attendance.inTime;
    const workHours = day.attendance.workHrs || 0;

    // ---- LATE ARRIVAL ----
    // ADJ-P worked for less than 5h30 is a half day (counts as P/A for PAA),
    // so late must use the P/A morning/afternoon-shift rule, not the full-day rule.
    const isAdjPPartial =
      (status === "ADJ-P" || status === "ADJP") &&
      isAdjustmentDayPartialPresent(getAdjustmentDayWorkMinutes(day));

    if (inTime && inTime !== "-") {
      const inMinutes = timeToMinutes(inTime);
      let dailyLateMins = 0;

      if (status === "P/A" || status === "PA" || isAdjPPartial) {
        if (inMinutes < MORNING_EVENING_CUTOFF_MINUTES) {
          if (inMinutes > STANDARD_START_MINUTES)
            dailyLateMins = inMinutes - STANDARD_START_MINUTES;
        } else if (inMinutes > EVENING_SHIFT_START_MINUTES) {
          dailyLateMins = inMinutes - EVENING_SHIFT_START_MINUTES;
        }
      } else if (status === "P") {
        if (inMinutes > STANDARD_START_MINUTES)
          dailyLateMins = inMinutes - STANDARD_START_MINUTES;
      } else if (isStaff && status === "ADJ-P") {
        if (inMinutes > STANDARD_START_MINUTES)
          dailyLateMins = inMinutes - STANDARD_START_MINUTES;
      }

      if (dailyLateMins > permissibleLateMins)
        lateMinsTotal += dailyLateMins;
    }

    // ---- WORK MINUTES CALCULATION ----
    let workMins = 0;
    if (typeof workHours === "string" && workHours.includes(":")) {
      const [h, m] = workHours.split(":").map(Number);
      workMins = h * 60 + (m || 0);
    } else if (!isNaN(Number(workHours))) {
      workMins = Number(workHours) * 60;
    }

    // Fallback: Calculate from In/Out if workMins is 0
    if (workMins === 0 && day.attendance.inTime && day.attendance.outTime && day.attendance.inTime !== "-" && day.attendance.outTime !== "-") {
      const inM = timeToMinutes(day.attendance.inTime);
      const outM = timeToMinutes(day.attendance.outTime);
      if (outM > inM) {
        workMins = outM - inM;
      }
    }

    // ---- EARLY DEPARTURE ----
    const earlyDepMins = Number(day.attendance.earlyDep) || 0;
    const isHalfDay = workMins > 0 && workMins <= 240;

    // 1. Skip early departure for explicit P/A and adj-P/A statuses
    if (status === "P/A" || status === "PA" ||
      status === "ADJ-P/A" || status === "ADJP/A" || status === "ADJ-PA") {
      // Skip
    }
    // 2. Handle adj-P
    else if (status === "ADJ-P" || status === "ADJP") {
      if (isHalfDay) {
        // Treat as adj-P/A -> Skip early departure
      } else {
        // Full Day adj-P -> Count early departure
        if (earlyDepMins > 0) earlyDepartureTotalMinutes += earlyDepMins;
      }
    }
    // 3. Count for others
    else {
      if (earlyDepMins > 0) earlyDepartureTotalMinutes += earlyDepMins;
    }

    // ---- LESS THAN 4 HOURS (P/A) ----
    // ❌ REMOVED: Logic removed to prevent double deduction with Early Departure
    // if ((status === "P/A" || status === "PA") && workMins < 240)
    //   lessThan4HrMins += 240 - workMins;
  });

  // ---------- Combine ----------
  const breakExcessMinutes =
    options?.includeBreaks && options.breakExcessMinutes
      ? options.breakExcessMinutes
      : 0;

  let total =
    lateMinsTotal + earlyDepartureTotalMinutes + lessThan4HrMins + breakExcessMinutes;

  if (isStaff)
    total = Math.max(0, total - STAFF_RELAXATION_MINUTES);

  return {
    totalCombinedMinutes: Math.round(total),
    lateMinsTotal: Math.round(lateMinsTotal),
    earlyDepartureTotalMinutes: Math.round(earlyDepartureTotalMinutes),
    lessThan4HrMins: Math.round(lessThan4HrMins),
    breakExcessMinutes: Math.round(breakExcessMinutes),
    isStaff,
  };
}
