import { calendarDaysInclusive, formatCalendarRange } from '@/lib/format/dates';
import type { Leave } from '../types';
import { isOnLeaveToday, OnLeaveToday } from './leave-status';

/** Date range, number of days (both ends included), and whether it covers today. */
export function LeaveDates({ leave }: { leave: Leave }) {
  const days = calendarDaysInclusive(leave.starts_on, leave.ends_on);
  return (
    <>
      <span className="tabular whitespace-nowrap">
        {formatCalendarRange(leave.starts_on, leave.ends_on)}
      </span>
      <span className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        {days} {days === 1 ? 'day' : 'days'}
        {isOnLeaveToday(leave) ? <OnLeaveToday /> : null}
      </span>
    </>
  );
}
