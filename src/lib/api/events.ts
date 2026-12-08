type Listener = () => void;

const listeners = new Set<Listener>();

/**
 * Subscribe to "the API answered 401". The session layer decides what that means: for a
 * signed-in admin it is the end of the session; on the sign-in screens it is handled locally.
 */
export function onUnauthenticated(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitUnauthenticated(): void {
  listeners.forEach((listener) => listener());
}
