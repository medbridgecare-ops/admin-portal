import { Search, X } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { cn } from '../cn';
import { controlStyles } from './input';

export interface SearchInputProps {
  /** Visible label text; also the accessible name. */
  label: string;
  value: string;
  onSearch: (value: string) => void;
  placeholder?: string;
  /** Delay before searching while typing. Enter searches at once. */
  debounceMs?: number;
  className?: string;
}

/** Searches as you type, after a pause, so every keystroke is not a request. */
export function SearchInput({
  label,
  value,
  onSearch,
  placeholder,
  debounceMs = 350,
  className,
}: SearchInputProps) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);

  // Follow outside changes (e.g. back button, "Clear filters").
  if (value !== synced) {
    setSynced(value);
    setDraft(value);
  }

  useEffect(() => {
    if (draft.trim() === value.trim()) return;
    const timer = window.setTimeout(() => onSearch(draft), debounceMs);
    return () => window.clearTimeout(timer);
  }, [draft, value, onSearch, debounceMs]);

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
        />
        <input
          id={id}
          type="search"
          value={draft}
          placeholder={placeholder}
          maxLength={100}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') onSearch(draft);
          }}
          className={cn(
            controlStyles,
            'min-h-10 pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden',
          )}
        />
        {draft ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setDraft('');
              onSearch('');
            }}
            className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-control p-1.5 text-ink-muted hover:text-ink"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
