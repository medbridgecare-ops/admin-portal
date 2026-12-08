import type { ReactNode } from 'react';
import { Link } from 'react-router';

export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="self-start text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
    >
      {children}
    </Link>
  );
}
