import { CalendarDays } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/design-system';
import { useSession } from '@/features/auth/session';

/** Opens the calendar narrowed to one patient or caregiver. */
export function ScheduleLink({ type, id }: { type: 'patient' | 'caregiver'; id: number }) {
  const { can } = useSession();
  if (!can('schedule.manage')) return null;
  return (
    <Button asChild variant="secondary" size="sm">
      <Link to={`/schedule?${type}=${id}`}>
        <CalendarDays aria-hidden />
        Schedule
      </Link>
    </Button>
  );
}
