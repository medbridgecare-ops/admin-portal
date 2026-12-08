export function caregiverCount(count: number): string {
  if (count === 0) return 'No caregivers';
  return count === 1 ? '1 caregiver' : `${count} caregivers`;
}
