import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import {
  Button,
  Dialog,
  Field,
  Input,
  Notice as Callout,
  PageHeader,
  Textarea,
  toast,
} from '@/design-system';
import { formErrorFrom } from '@/lib/api/form-errors';
import { BackLink } from '@/lib/ui/record';
import { useDocumentTitle } from '@/lib/use-document-title';
import { usePostNotice, type NoticeInput } from '../api';

/** The API's rules (StoreNoticeRequest). */
const schema = z.object({
  title: z.string().trim().min(1, 'Enter a title.').max(150, 'Use 150 characters or fewer.'),
  body: z.string().trim().min(1, 'Enter the message.').max(5000, 'Use 5,000 characters or fewer.'),
});
const fields = ['title', 'body'] as const;

export function NewNoticePage() {
  useDocumentTitle('Write a notice');
  const navigate = useNavigate();
  const post = usePostNotice();
  const [formError, setFormError] = useState<string | null>(null);
  /** The checked notice awaiting confirmation. Posting cannot be undone. */
  const [review, setReview] = useState<NoticeInput | null>(null);
  const form = useForm<NoticeInput>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', body: '' },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit((values) => {
    setFormError(null);
    setReview(values);
  });

  const confirm = () => {
    if (!review) return;
    post.mutate(review, {
      onSuccess: () => {
        toast.success('Notice posted');
        navigate('/notices', { replace: true });
      },
      onError: (error) => {
        // Back to the form, where the message and any field errors are shown.
        setReview(null);
        setFormError(formErrorFrom(error, form.setError, fields));
      },
    });
  };

  return (
    <>
      <PageHeader
        before={<BackLink to="/notices">Notice board</BackLink>}
        title="Write a notice"
        description="Every caregiver can read it in the app. Do not include patients’ names or details about their care."
      />

      <form noValidate onSubmit={submit} className="flex max-w-xl flex-col gap-6">
        {formError ? (
          <Callout tone="critical" role="alert" title="The notice was not posted">
            {formError}
          </Callout>
        ) : null}
        <Field label="Title" required error={errors.title?.message}>
          <Input autoComplete="off" maxLength={150} {...form.register('title')} />
        </Field>
        <Field label="Message" required error={errors.body?.message}>
          <Textarea rows={10} maxLength={5000} {...form.register('body')} />
        </Field>
        <div className="flex flex-wrap gap-3">
          <Button type="submit">Review notice</Button>
          <Button asChild variant="secondary">
            <Link to="/notices">Cancel</Link>
          </Button>
        </div>
      </form>

      <Dialog
        open={review !== null}
        onOpenChange={(open) => !open && !post.isPending && setReview(null)}
        title="Post this notice?"
        description="It goes to all active caregivers straight away, with a push notification. It cannot be edited or withdrawn."
        footer={
          <>
            <Button variant="secondary" disabled={post.isPending} onClick={() => setReview(null)}>
              Keep editing
            </Button>
            <Button pending={post.isPending} onClick={confirm}>
              Post notice
            </Button>
          </>
        }
      >
        {review ? (
          <div className="flex flex-col gap-2 rounded-control border border-line bg-sunken p-4 [overflow-wrap:anywhere]">
            <p className="font-semibold text-ink">{review.title}</p>
            <p className="text-sm whitespace-pre-line text-ink">{review.body}</p>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
