import { useEffect } from 'react';

const APP_NAME = 'Medbridge Admin';

/** Sets the tab title, e.g. "Patients – Medbridge Admin" (WCAG 2.4.2). */
export function useDocumentTitle(title: string | undefined): void {
  useEffect(() => {
    document.title = title ? `${title} – ${APP_NAME}` : APP_NAME;
  }, [title]);
}
