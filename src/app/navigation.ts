import {
  CalendarDays,
  CalendarOff,
  ClipboardList,
  Bell,
  Clock,
  FileText,
  House,
  Map as MapIcon,
  Megaphone,
  ScrollText,
  ShieldCheck,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import type { Permission } from '@/lib/permissions';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Hidden unless the signed-in admin has it. */
  permission?: Permission;
  /** Match only the exact path (for the home link). */
  end?: boolean;
  /** For the home page: what the module is for, in a sentence. */
  summary?: string;
  /** For the home page: the module's most common task. */
  start?: { to: string; label: string };
}

/** Main navigation, also listed on the home page. Modules are added here as they are built. */
export const navigation: NavItem[] = [
  { to: '/', label: 'Home', icon: House, end: true },
  {
    to: '/schedule',
    label: 'Schedule',
    icon: CalendarDays,
    permission: 'schedule.manage',
    summary: 'Visits to patients, and who is making them.',
    start: { to: '/schedule/new', label: 'Schedule visit' },
  },
  {
    to: '/patients',
    label: 'Patients',
    icon: ClipboardList,
    permission: 'patients.manage',
    summary: 'Patient records, allergies, prescribed medication and assigned caregivers.',
    start: { to: '/patients/new', label: 'Register patient' },
  },
  {
    to: '/caregivers',
    label: 'Caregivers',
    icon: UsersRound,
    permission: 'caregivers.manage',
    summary: 'Caregiver accounts and the access codes that open the Medbridge app.',
    start: { to: '/caregivers/new', label: 'Add caregiver' },
  },
  {
    to: '/zones',
    label: 'Zones',
    icon: MapIcon,
    permission: 'zones.manage',
    summary: 'The areas on the map each caregiver works in.',
    start: { to: '/zones/new', label: 'Draw a zone' },
  },
  {
    to: '/care-reports',
    label: 'Care reports',
    icon: FileText,
    permission: 'care-reports.manage',
    summary: 'What caregivers wrote about each visit, to approve or return with a comment.',
  },
  {
    to: '/leave',
    label: 'Leave',
    icon: CalendarOff,
    permission: 'leave.manage',
    summary: 'Days caregivers are away.',
    start: { to: '/leave/new', label: 'Record leave' },
  },
  {
    to: '/timesheets',
    label: 'Timesheets',
    icon: Clock,
    permission: 'timesheets.manage',
    summary: 'Hours each caregiver worked, to check, approve and export for payroll.',
  },
  {
    to: '/notices',
    label: 'Notice board',
    icon: Megaphone,
    permission: 'notices.manage',
    summary: 'Messages to all caregivers, shown in the Medbridge app.',
    start: { to: '/notices/new', label: 'Write a notice' },
  },
  {
    to: '/notifications',
    label: 'Notification delivery',
    icon: Bell,
    permission: 'notifications.read',
    summary: 'Whether each notification to a caregiver was sent and delivered.',
  },
  {
    to: '/activity-log',
    label: 'Activity log',
    icon: ScrollText,
    permission: 'activity-log.read',
    summary: 'Every sign-in, change and patient record view.',
  },
  {
    to: '/administrators',
    label: 'Administrators',
    icon: ShieldCheck,
    permission: 'administrators.manage',
    summary: 'Who can sign in to this portal, and with which role.',
    start: { to: '/administrators/new', label: 'Invite administrator' },
  },
];
