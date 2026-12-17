import { TZDate } from '@date-fns/tz';
import {
  differenceInCalendarDays,
  differenceInYears,
  format,
  formatDistanceStrict,
  parseISO,
} from 'date-fns';
import { enGB } from 'date-fns/locale';

/** Every date and time is shown in UK time, whatever the browser's zone (NFR-15). */
export const UK_TIME_ZONE = 'Europe/London';

const inUk = (iso: string) => new TZDate(parseISO(iso), UK_TIME_ZONE);

/** `2026-03-29T00:30:00Z` → `29 Mar 2026, 01:30` (BST applied). */
export function formatDateTime(iso: string): string {
  return format(inUk(iso), 'd MMM yyyy, HH:mm', { locale: enGB });
}

/** Timestamp → `29 Mar 2026` in UK time. */
export function formatDate(iso: string): string {
  return format(inUk(iso), 'd MMM yyyy', { locale: enGB });
}

/**
 * Calendar date (`YYYY-MM-DD`, e.g. a date of birth) → `4 Jul 1950`. No time-zone shift:
 * a calendar date is the same day everywhere.
 */
export function formatCalendarDate(date: string): string {
  return format(parseISO(date), 'd MMM yyyy', { locale: enGB });
}

/**
 * Two calendar dates as a range, both days included: `22 Dec 2026` for one day,
 * `22 – 26 Dec 2026`, `29 Dec 2026 – 2 Jan 2027`. Weekdays are added when asked, to help
 * people check dates before saving.
 */
export function formatCalendarRange(
  start: string,
  end: string,
  { weekday = false }: { weekday?: boolean } = {},
): string {
  const from = parseISO(start);
  const to = parseISO(end);
  const day = weekday ? 'EEE d' : 'd';
  const full = (date: Date) => format(date, `${day} MMM yyyy`, { locale: enGB });
  if (start === end) return full(from);
  const sameYear = from.getFullYear() === to.getFullYear();
  const sameMonth = sameYear && from.getMonth() === to.getMonth();
  const first =
    sameMonth && !weekday
      ? format(from, day, { locale: enGB })
      : sameYear
        ? format(from, `${day} MMM`, { locale: enGB })
        : full(from);
  return `${first} – ${full(to)}`;
}

/** Days from start to end, both included: `2026-12-22` to `2026-12-26` is 5. */
export function calendarDaysInclusive(start: string, end: string): number {
  return differenceInCalendarDays(parseISO(end), parseISO(start)) + 1;
}

/** Age in whole years on today's UK date. */
export function ageFrom(dateOfBirth: string, now: Date = new Date()): number {
  const today = new TZDate(now, UK_TIME_ZONE);
  const ukToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return differenceInYears(ukToday, parseISO(dateOfBirth));
}

/** Today's calendar date in the UK as `YYYY-MM-DD`. */
export function ukToday(now: Date = new Date()): string {
  return format(new TZDate(now, UK_TIME_ZONE), 'yyyy-MM-dd');
}

/** `3 minutes ago`-style text for recent activity, with the exact time kept for a tooltip. */
export function formatRelative(iso: string, now: Date = new Date()): string {
  return formatDistanceStrict(parseISO(iso), now, { addSuffix: true, locale: enGB });
}

/** Timestamp → `09:00` in UK time. */
export function formatTime(iso: string): string {
  return format(inUk(iso), 'HH:mm');
}

/** The UK calendar date a timestamp falls on, as `YYYY-MM-DD`. */
export function ukDateOf(iso: string): string {
  return format(inUk(iso), 'yyyy-MM-dd');
}
