import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { buttonStyles } from '@/design-system';
import { useDocumentTitle } from '@/lib/use-document-title';

export function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <div className="flex flex-col items-start gap-4 py-12">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="max-w-prose text-ink-muted">
        Check the address, or go back to the home page. If you followed a link, the record may have
        moved.
      </p>
      <Link to="/" className={buttonStyles({ variant: 'secondary' })}>
        Go to home
      </Link>
    </div>
  );
}

export function ForbiddenPage() {
  useDocumentTitle('No access');
  return (
    <div className="flex flex-col items-start gap-4 py-12">
      <h1 className="text-2xl font-bold">You do not have access to this page</h1>
      <p className="max-w-prose text-ink-muted">
        Your role does not include it. If you need access, ask a Super admin.
      </p>
      <Link to="/" className={buttonStyles({ variant: 'secondary' })}>
        Go to home
      </Link>
    </div>
  );
}

/** Shown when a page fails to render. Keeps technical detail out of the screen and the console. */
export function RouteErrorPage() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  if (notFound) return <NotFoundPage />;
  return <ErrorScreen />;
}

function ErrorScreen() {
  useDocumentTitle('Something went wrong');
  return (
    <main className="flex min-h-dvh flex-col items-start gap-4 p-10">
      <h1 className="text-2xl font-bold">This page could not be shown</h1>
      <p className="max-w-prose text-ink-muted">
        Reload the page to try again. If it keeps happening, tell the person who supports the portal
        what you were doing.
      </p>
      <button type="button" className={buttonStyles()} onClick={() => window.location.reload()}>
        Reload page
      </button>
    </main>
  );
}
