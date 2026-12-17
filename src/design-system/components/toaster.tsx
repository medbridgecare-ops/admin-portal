import { Toaster as Sonner, toast } from 'sonner';

/** Results of actions, success or failure. Errors that need fixing are also shown inline. */
export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      closeButton
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'pointer-events-auto flex w-[22rem] items-start gap-3 rounded-surface border border-line bg-surface px-4 py-3 text-sm text-ink shadow-overlay',
          title: 'font-semibold',
          description: 'text-ink-muted',
          closeButton: 'order-last ml-auto text-ink-muted hover:text-ink',
          success: 'border-l-4 border-l-positive',
          error: 'border-l-4 border-l-critical',
        },
      }}
    />
  );
}

export { toast };
