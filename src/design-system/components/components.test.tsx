import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  Button,
  ConfirmDialog,
  Dialog,
  Toaster,
  toast,
  Field,
  Input,
  SearchInput,
  SecretReveal,
  SortableTh,
  StatusPill,
  statusIcons,
  Table,
  THead,
  type SortDirection,
} from '../index';

describe('Field', () => {
  it('labels the control and links hint and error to it', () => {
    render(
      <Field label="Date of birth" hint="As on their records." error="Enter a past date." required>
        <Input type="date" />
      </Field>,
    );
    const input = screen.getByLabelText(/date of birth/i);
    expect(input).toBeRequired();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter a past date. As on their records.');
    expect(screen.getByText('Required')).toBeInTheDocument();
  });

  it('marks optional fields', () => {
    render(
      <Field label="Preferred name">
        <Input />
      </Field>,
    );
    expect(screen.getByText('Optional')).toBeInTheDocument();
    expect(screen.getByLabelText(/preferred name/i)).not.toBeRequired();
  });
});

describe('Button', () => {
  it('is disabled and busy while pending', () => {
    render(<Button pending>Save changes</Button>);
    const button = screen.getByRole('button', { name: /save changes/i });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });
});

describe('StatusPill', () => {
  it('always carries words, not only colour', () => {
    render(
      <StatusPill tone="critical" icon={statusIcons.revoked}>
        Code revoked
      </StatusPill>,
    );
    expect(screen.getByText('Code revoked')).toBeVisible();
  });
});

describe('SortableTh', () => {
  function Harness() {
    const [direction, setDirection] = useState<SortDirection | undefined>(undefined);
    return (
      <Table caption="Patients">
        <THead>
          <tr>
            <SortableTh direction={direction} onSort={setDirection}>
              Name
            </SortableTh>
          </tr>
        </THead>
      </Table>
    );
  }

  it('announces sort order and toggles with the keyboard', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const header = screen.getByRole('columnheader', { name: /name/i });
    expect(header).toHaveAttribute('aria-sort', 'none');
    screen.getByRole('button', { name: /name/i }).focus();
    await user.keyboard('{Enter}');
    expect(header).toHaveAttribute('aria-sort', 'ascending');
    await user.keyboard('{Enter}');
    expect(header).toHaveAttribute('aria-sort', 'descending');
  });
});

describe('SecretReveal', () => {
  it('cannot be dismissed until the admin confirms they saved the code', async () => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    render(
      <SecretReveal
        secrets={['K7QP-M3XW-9HTD']}
        label="access code"
        instructions="Shown once."
        acknowledgement="I have saved this code"
        onDone={onDone}
      />,
    );
    expect(screen.getByText('K7QP-M3XW-9HTD')).toBeInTheDocument();
    const done = screen.getByRole('button', { name: 'Done' });
    expect(done).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /i have saved this code/i }));
    await user.click(done);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});

describe('ConfirmDialog', () => {
  it('names the action on the confirm button and supports Escape to cancel', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Revoke access code?"
        confirmLabel="Revoke code"
        tone="danger"
        onConfirm={() => {}}
      >
        The app signs out straight away.
      </ConfirmDialog>,
    );
    expect(screen.getByRole('dialog', { name: 'Revoke access code?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Revoke code' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('SearchInput', () => {
  it('searches after a pause, and at once on Enter', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<SearchInput label="Search patients" value="" onSearch={onSearch} debounceMs={50} />);
    const input = screen.getByRole('searchbox', { name: 'Search patients' });
    await user.type(input, 'oka');
    await vi.waitFor(() => expect(onSearch).toHaveBeenLastCalledWith('oka'));
    onSearch.mockClear();
    await user.type(input, 'f{Enter}');
    expect(onSearch).toHaveBeenCalledWith('okaf');
  });
});

describe('Dialog with a toast on screen', () => {
  it('stays open when the toast is clicked', async () => {
    const onOpenChange = vi.fn();
    // sonner captures the pointer on press; jsdom does not implement it.
    Element.prototype.setPointerCapture ??= () => undefined;
    Element.prototype.releasePointerCapture ??= () => undefined;
    // jsdom does not load Tailwind, so the toast's `pointer-events-auto` has no effect here.
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    render(
      <>
        <Toaster />
        <Dialog open onOpenChange={onOpenChange} title="Edit details" />
      </>,
    );
    act(() => {
      toast.error('The server had a problem.');
    });
    await user.click(await screen.findByText('The server had a problem.'));
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
