import { ScrollText } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/design-system';
import { useSession } from '@/features/auth/session';

/** Opens the activity log narrowed to one record. Hidden without permission to read the log. */
export function ActivityLink({
  type,
  id,
}: {
  type: 'patient' | 'caregiver' | 'service_area';
  id: number;
}) {
  const { can } = useSession();
  if (!can('activity-log.read')) return null;
  return (
    <Button asChild variant="secondary" size="sm">
      <Link to={`/activity-log?subject_type=${type}&subject_id=${id}`}>
        <ScrollText aria-hidden />
        Activity log
      </Link>
    </Button>
  );
}
