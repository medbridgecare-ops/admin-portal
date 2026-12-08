import { useEffect, useRef } from 'react';
import { useBlocker } from 'react-router';
import { z } from 'zod';
import { ConfirmDialog } from '@/design-system';
import { isApiError } from '@/lib/api';
import { MAX_POSITIONS, positionCount } from '../boundary';
import type { Boundary } from '../types';

/** StoreServiceAreaRequest: required, at most 100 characters, unique ignoring case (API only). */
export const zoneNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name for the zone.')
    .max(100, 'Use 100 characters or fewer.'),
});
export type ZoneNameForm = z.infer<typeof zoneNameSchema>;

/** Why a shape cannot be saved, checked before sending it. */
export function shapeProblem(boundary: Boundary | null): string | null {
  if (!boundary) return 'Draw the zone on the map.';
  const count = positionCount(boundary);
  if (count > MAX_POSITIONS)
    return `The shape has ${count.toLocaleString('en-GB')} corners. Use ${MAX_POSITIONS.toLocaleString('en-GB')} or fewer: simplify the outline.`;
  return null;
}

/** The API's objection to a shape (ServiceAreaBoundary), in the portal's words. */
export function shapeErrorFrom(error: unknown): string | null {
  if (!isApiError(error)) return null;
  const message = error.messageFor('boundary');
  if (!message) return null;
  if (/cross/i.test(message))
    return 'Two edges of the outline cross. Move the corners so the outline does not cross itself.';
  return `The shape was not accepted: ${message}`;
}

/**
 * Asks before leaving a page with an unsaved shape: drawing one again is real work. Call
 * `allowLeaving()` before navigating away after saving.
 */
export function useUnsavedShapeGuard(dirty: boolean) {
  const allowed = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !allowed.current && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const dialog = (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      onOpenChange={(open) => !open && blocker.reset?.()}
      title="Leave without saving the shape?"
      confirmLabel="Leave without saving"
      tone="danger"
      onConfirm={() => blocker.proceed?.()}
    >
      <p>The changes you made on the map will be lost.</p>
    </ConfirmDialog>
  );

  return {
    dialog,
    allowLeaving: () => {
      allowed.current = true;
    },
  };
}
