/** The product name on the ink rail. Used by the signed-in shell and the sign-in screens. */
export function Wordmark() {
  return (
    <div className="flex flex-col leading-tight">
      <span className="text-lg font-bold tracking-tight text-rail-ink">Medbridge</span>
      <span className="text-xs text-rail-muted">Care administration</span>
    </div>
  );
}
