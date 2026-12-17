import { Pencil, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useForm, type FieldValues, type Path, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { Button, Dialog, Notice, toast } from '@/design-system';
import { formErrorFrom } from '@/lib/api/form-errors';

/* ---------- Shared: an add/edit dialog that sends only changed fields ---------- */

function changedFields<T extends object>(values: T, initial: T | null): Partial<T> {
  if (!initial) return values;
  return Object.fromEntries(
    // The form holds '' and '1' where the schema produces null and 1.
    Object.entries(values).filter(
      ([key, value]) => String(initial[key as keyof T] ?? '') !== String(value ?? ''),
    ),
  ) as Partial<T>;
}

interface EditorProps<T extends FieldValues> {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: T | null;
  blank: T;
  resolver: Resolver<T>;
  fields: readonly Path<T>[];
  submitLabel: string;
  pending: boolean;
  save: (changes: Partial<T>) => Promise<unknown>;
  savedMessage: string;
  children: (form: ReturnType<typeof useForm<T>>) => ReactNode;
}

export function RecordEditor<T extends FieldValues>({
  title,
  open,
  onOpenChange,
  initial,
  blank,
  resolver,
  fields,
  submitLabel,
  pending,
  save,
  savedMessage,
  children,
}: EditorProps<T>) {
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<T>({ resolver, values: initial ?? blank });

  const close = () => {
    setFormError(null);
    form.reset(initial ?? blank);
    onOpenChange(false);
  };

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    const changes = changedFields(values, initial);
    if (Object.keys(changes).length === 0) return close();
    try {
      await save(changes);
      toast.success(savedMessage);
      close();
    } catch (error) {
      setFormError(formErrorFrom(error, form.setError, fields));
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (next) onOpenChange(true);
        else close();
      }}
      title={title}
      footer={
        <>
          <Button variant="secondary" disabled={pending} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form="record-editor" pending={pending}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id="record-editor" noValidate onSubmit={submit} className="flex flex-col gap-5">
        {formError ? (
          <Notice tone="critical" role="alert" title="Nothing was saved">
            {formError}
          </Notice>
        ) : null}
        {children(form)}
      </form>
    </Dialog>
  );
}

export function RowActions({
  label,
  onEdit,
  onRemove,
}: {
  label: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex shrink-0 gap-1">
      <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Edit ${label}`}>
        <Pencil aria-hidden />
        Edit
      </Button>
      <Button variant="ghost" size="sm" onClick={onRemove} aria-label={`Remove ${label}`}>
        <Trash2 aria-hidden />
        Remove
      </Button>
    </div>
  );
}

export const required = (message: string) =>
  z.string().trim().min(1, message).max(255, 'Use 255 characters or fewer.');
