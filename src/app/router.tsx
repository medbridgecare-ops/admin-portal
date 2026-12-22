import type { ComponentType } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import {
  LoadingScreen,
  RedirectIfSignedIn,
  RequirePermission,
  RequireSession,
} from '@/features/auth/guards';
import { ForbiddenPage, NotFoundPage, RouteErrorPage } from './pages/status-pages';
import { AppShell } from './shell';

/*
 * Route-level code splitting (IMP-40). Each page's code, and the form and date libraries only
 * pages use, download when the page is first opened. Guards, the shell and status pages stay in
 * the main bundle because they render before any page. A page is named by its module and export.
 */
function page<M, K extends keyof M>(
  load: () => Promise<M>,
  name: K & (M[K] extends ComponentType ? K : never),
): Pick<RouteObject, 'lazy'> {
  return {
    lazy: async () => ({ Component: (await load())[name] as ComponentType }),
  };
}

const pages = {
  home: page(() => import('./pages/home-page'), 'HomePage'),
  signIn: page(() => import('@/features/auth/pages/sign-in-page'), 'SignInPage'),
  forgotPassword: page(
    () => import('@/features/auth/pages/forgot-password-page'),
    'ForgotPasswordPage',
  ),
  setPassword: page(() => import('@/features/auth/pages/set-password-page'), 'SetPasswordPage'),
  caregivers: page(
    () => import('@/features/caregivers/pages/caregivers-list-page'),
    'CaregiversListPage',
  ),
  newCaregiver: page(
    () => import('@/features/caregivers/pages/new-caregiver-page'),
    'NewCaregiverPage',
  ),
  caregiver: page(
    () => import('@/features/caregivers/pages/caregiver-detail-page'),
    'CaregiverDetailPage',
  ),
  patients: page(() => import('@/features/patients/pages/patients-list-page'), 'PatientsListPage'),
  registerPatient: page(
    () => import('@/features/patients/pages/register-patient-page'),
    'RegisterPatientPage',
  ),
  patient: page(() => import('@/features/patients/pages/patient-record-page'), 'PatientRecordPage'),
  schedule: page(() => import('@/features/scheduling/pages/schedule-page'), 'SchedulePage'),
  newVisit: page(() => import('@/features/scheduling/pages/new-visit-page'), 'NewVisitPage'),
  zones: page(() => import('@/features/zones/pages/zones-list-page'), 'ZonesListPage'),
  newZone: page(() => import('@/features/zones/pages/new-zone-page'), 'NewZonePage'),
  zone: page(() => import('@/features/zones/pages/zone-page'), 'ZonePage'),
  leave: page(() => import('@/features/leave/pages/leave-list-page'), 'LeaveListPage'),
  recordLeave: page(() => import('@/features/leave/pages/record-leave-page'), 'RecordLeavePage'),
  leaveRequest: page(() => import('@/features/leave/pages/leave-request-page'), 'LeaveRequestPage'),
  timesheets: page(() => import('@/features/timesheets/pages/week-page'), 'WeekPage'),
  timesheet: page(() => import('@/features/timesheets/pages/timesheet-page'), 'TimesheetPage'),
  careReports: page(
    () => import('@/features/care-reports/pages/care-reports-list-page'),
    'CareReportsListPage',
  ),
  careReport: page(
    () => import('@/features/care-reports/pages/care-report-page'),
    'CareReportPage',
  ),
  deliveries: page(
    () => import('@/features/notifications/pages/deliveries-page'),
    'DeliveriesPage',
  ),
  notices: page(() => import('@/features/notices/pages/notices-list-page'), 'NoticesListPage'),
  newNotice: page(() => import('@/features/notices/pages/new-notice-page'), 'NewNoticePage'),
  activityLog: page(
    () => import('@/features/activity-log/pages/activity-log-page'),
    'ActivityLogPage',
  ),
  administrators: page(
    () => import('@/features/administrators/pages/administrators-list-page'),
    'AdministratorsListPage',
  ),
  inviteAdministrator: page(
    () => import('@/features/administrators/pages/invite-administrator-page'),
    'InviteAdministratorPage',
  ),
};

/**
 * Development-only routes. `import.meta.env.DEV` is replaced with `false` in production builds,
 * so the branch and its dynamic import are removed from the bundle.
 */
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [{ path: '/_design', ...page(() => import('./pages/design-preview'), 'default') }]
  : [];

export const routes: RouteObject[] = [
  {
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <LoadingScreen />,
    children: [
      {
        element: <RedirectIfSignedIn />,
        children: [
          { path: '/sign-in', ...pages.signIn },
          { path: '/forgot-password', ...pages.forgotPassword },
        ],
      },
      // Open whether or not someone is signed in: an emailed link must always work.
      { path: '/set-password', ...pages.setPassword },
      {
        element: <RequireSession />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, ...pages.home },
              {
                element: <RequirePermission permission="caregivers.manage" />,
                children: [
                  { path: '/caregivers', ...pages.caregivers },
                  { path: '/caregivers/new', ...pages.newCaregiver },
                  { path: '/caregivers/:caregiverId', ...pages.caregiver },
                ],
              },
              {
                element: <RequirePermission permission="patients.manage" />,
                children: [
                  { path: '/patients', ...pages.patients },
                  { path: '/patients/new', ...pages.registerPatient },
                  { path: '/patients/:patientId', ...pages.patient },
                ],
              },
              {
                element: <RequirePermission permission="schedule.manage" />,
                children: [
                  { path: '/schedule', ...pages.schedule },
                  { path: '/schedule/new', ...pages.newVisit },
                ],
              },
              {
                element: <RequirePermission permission="zones.manage" />,
                children: [
                  { path: '/zones', ...pages.zones },
                  { path: '/zones/new', ...pages.newZone },
                  { path: '/zones/:zoneId', ...pages.zone },
                ],
              },
              {
                element: <RequirePermission permission="leave.manage" />,
                children: [
                  { path: '/leave', ...pages.leave },
                  { path: '/leave/new', ...pages.recordLeave },
                  { path: '/leave/:id', ...pages.leaveRequest },
                ],
              },
              {
                element: <RequirePermission permission="timesheets.manage" />,
                children: [
                  { path: '/timesheets', ...pages.timesheets },
                  { path: '/timesheets/:caregiverId/:week', ...pages.timesheet },
                ],
              },
              {
                element: <RequirePermission permission="care-reports.manage" />,
                children: [
                  { path: '/care-reports', ...pages.careReports },
                  { path: '/care-reports/:id', ...pages.careReport },
                ],
              },
              {
                element: <RequirePermission permission="notifications.read" />,
                children: [{ path: '/notifications', ...pages.deliveries }],
              },
              {
                element: <RequirePermission permission="notices.manage" />,
                children: [
                  { path: '/notices', ...pages.notices },
                  { path: '/notices/new', ...pages.newNotice },
                ],
              },
              {
                element: <RequirePermission permission="activity-log.read" />,
                children: [{ path: '/activity-log', ...pages.activityLog }],
              },
              {
                element: <RequirePermission permission="administrators.manage" />,
                children: [
                  { path: '/administrators', ...pages.administrators },
                  { path: '/administrators/new', ...pages.inviteAdministrator },
                ],
              },
              { path: '/forbidden', element: <ForbiddenPage /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
      ...devRoutes,
    ],
  },
];

export function createRouter() {
  return createBrowserRouter(routes);
}
