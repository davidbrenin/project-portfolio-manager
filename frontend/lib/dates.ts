import { formatIsoDate } from "@/lib/format";

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

function toUtcDate(isoDate: string): Date | null {
  if (!ISO_DATE_PATTERN.test(isoDate)) return null;
  const [year, month, day] = isoDate.split("-").map(Number);
  if (month < 1 || month > 12 || day < 1) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isMonday(isoDate: string): boolean {
  return toUtcDate(isoDate)?.getUTCDay() === 1;
}

export function addDays(isoDate: string, days: number): string {
  const date = toUtcDate(isoDate);
  if (!date) return isoDate;
  return toIsoDate(new Date(date.getTime() + days * DAY_MS));
}

/** Returns the Monday of the week containing the given date. */
export function mondayOf(isoDate: string): string {
  const date = toUtcDate(isoDate);
  if (!date) return isoDate;
  const offset = (date.getUTCDay() + 6) % 7;
  return addDays(isoDate, -offset);
}

export function formatWeekRange(weekStart: string): string {
  return `${formatIsoDate(weekStart)} – ${formatIsoDate(addDays(weekStart, 6))}`;
}
