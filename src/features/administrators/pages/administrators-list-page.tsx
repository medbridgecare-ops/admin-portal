import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import {
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Field,
  Notice,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  SortableTh,
  Table,
  TBody,
  Th,
  THead,
  Td,
  Tr,
  toast,
} from '@/design-system';
import { useAdmin } from '@/features/auth/session';
import { describeError, isApiError } from '@/lib/api';
import { formatDate } from '@/lib/format/dates';
import { ListBody } from '@/lib/list/list-body';
import { useListParams, type ListConfig } from '@/lib/list/use-list-params';
import { AccountStatus } from '@/lib/ui/account-status';
import { DetailRow } from '@/lib/ui/record';
import { useDocumentTitle } from '@/lib/use-document-title';
import { useAdministrators, useResetSecondFactor, useSetAdministratorActive } from '../api';
import { RoleLabel, SecondFactorStatus } from '../components/administrator-status';
import type { Administrator, AdministratorFilter, AdministratorSort } from '../types';

const listConfig: ListConfig<AdministratorSort, AdministratorFilter> = {
  sortable: ['name', 'email', 'role', 'created_at'],
  defaultSort: { field: 'created_at', direction: 'desc' },
  filters: { role: ['administrator', 'super_admin'], status: ['active', 'deactivated'] },
  perPage: 25,
};

const COLUMNS = 7;

type Action = 'deactivate' | 'reactivate' | 'reset';

/** A refused action, in words. 409 `errors.administrator`: not allowed on your own account. */
function actionError(error: unknown): string {
  if (isApiError(error) && error.kind === 'conflict' && error.hasKey('administrator'))
    return 'You cannot do this to your own account. Ask another Super admin.';
  return describeError(error);
}

function ManageDialog({
  admin,
  onClose,
  onAction,
}: {
  admin: Administrator | null;
  onClose: () => void;
  onAction: (action: Action) => void;
}) {
  const active = admin?.status === 'active';
  return (
    <Dialog
      open={admin !== null}
      onOpenChange={(open) => !open && onClose()}
      title={admin?.name ?? 'Administrator'}
      size="sm"
    >
      {admin ? (
        <div className="flex flex-col gap-6">
          <dl className="flex flex-col gap-3">
            <DetailRow term="Email">{admin.email}</DetailRow>
            <DetailRow term="Role">
              <RoleLabel role={admin.role} />
            </DetailRow>
            <DetailRow term="Account">
              <AccountStatus status={admin.status} />
            </DetailRow>
            <DetailRow term="Second factor">
              <SecondFactorStatus
                enabled={admin.two_factor_enabled}
                accountActive={admin.status === 'active'}
              />
            </DetailRow>
            <DetailRow term="Invited">{formatDate(admin.created_at)}</DetailRow>
          </dl>

          {active ? (
            <div className="flex flex-col gap-3 border-t border-line pt-5">
              {admin.two_factor_enabled ? (
                <div className="flex flex-col items-start gap-2">
                  <p className="text-sm text-ink">
                    Lost their phone or authenticator app? Reset it so they can set up a new one.
                  </p>
                  <Button variant="secondary" onClick={() => onAction('reset')}>
                    Reset second factor
                  </Button>
                </div>
              ) : null}
              <div className="flex flex-col items-start gap-2">
                <p className="text-sm text-ink">
                  Deactivating signs them out at once and stops them signing in. Their activity is
                  kept.
                </p>
                <Button variant="danger" onClick={() => onAction('deactivate')}>
                  Deactivate administrator
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-2 border-t border-line pt-5">
              <p className="text-sm text-ink">
                This account is deactivated and cannot sign in. Its activity is kept.
              </p>
              <Button variant="secondary" onClick={() => onAction('reactivate')}>
                Reactivate administrator
              </Button>
            </div>
          )}
        </div>
      ) : null}
    </Dialog>
  );
}

export function AdministratorsListPage() {
  useDocumentTitle('Administrators');
  const me = useAdmin();
  const list = useListParams(listConfig);
  const query = useAdministrators(list.params);
  const page = query.data;
  const filtered = Boolean(list.search || list.filters.role || list.filters.status);

  const [managing, setManaging] = useState<Administrator | null>(null);
  const [confirm, setConfirm] = useState<{ admin: Administrator; action: Action } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const setActive = useSetAdministratorActive();
  const reset = useResetSecondFactor();
  const pending = setActive.isPending || reset.isPending;

  const sortProps = (field: AdministratorSort) => ({
    direction: list.sort.field === field ? list.sort.direction : undefined,
    onSort: (direction: 'asc' | 'desc') => list.setSort({ field, direction }),
  });

  const run = () => {
    if (!confirm) return;
    const { admin, action } = confirm;
    setError(null);
    const request =
      action === 'reset'
        ? reset.mutateAsync(admin.id)
        : setActive.mutateAsync({ id: admin.id, active: action === 'reactivate' });
    const done = {
      reset: 'Second factor reset',
      deactivate: 'Administrator deactivated',
      reactivate: 'Administrator reactivated',
    }[action];
    request
      .then(() => toast.success(done))
      .catch((failure: unknown) => setError(actionError(failure)))
      .finally(() => setConfirm(null));
  };

  const target = confirm?.admin;
  const first = target ? (target.name.split(' ')[0] ?? target.name) : '';

  return (
    <>
      <PageHeader
        title="Administrators"
        description="Who can sign in to this portal, and with which role."
        actions={
          <Button asChild>
            <Link to="/administrators/new">
              <Plus aria-hidden />
              Invite administrator
            </Link>
          </Button>
        }
      />

      {error ? (
        <Notice tone="critical" role="alert" title="That did not work">
          {error}
        </Notice>
      ) : null}

      <div className="flex flex-wrap items-end gap-4">
        <SearchInput
          label="Search administrators"
          placeholder="Name or email"
          value={list.search}
          onSearch={list.setSearch}
          className="w-full sm:w-80"
        />
        <Field label="Role" hideRequirement className="w-48">
          <Select
            value={list.filters.role ?? ''}
            onChange={(event) => list.setFilter('role', event.target.value || undefined)}
          >
            <option value="">All</option>
            <option value="administrator">Administrator</option>
            <option value="super_admin">Super admin</option>
          </Select>
        </Field>
        <Field label="Account status" hideRequirement className="w-48">
          <Select
            value={list.filters.status ?? ''}
            onChange={(event) => list.setFilter('status', event.target.value || undefined)}
          >
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="deactivated">Deactivated</option>
          </Select>
        </Field>
        {filtered ? (
          <Button variant="ghost" onClick={list.reset}>
            Clear filters
          </Button>
        ) : null}
      </div>

      <div
        className="overflow-hidden rounded-surface border border-line bg-surface"
        aria-busy={query.isFetching || undefined}
      >
        <Table caption="Administrators">
          <THead>
            <tr>
              <SortableTh {...sortProps('name')}>Name</SortableTh>
              <SortableTh {...sortProps('email')} className="hidden lg:table-cell">
                Email
              </SortableTh>
              <SortableTh {...sortProps('role')}>Role</SortableTh>
              <Th>Account</Th>
              <Th>Second factor</Th>
              <SortableTh {...sortProps('created_at')} firstDirection="desc">
                Invited
              </SortableTh>
              <Th>
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </THead>
          <TBody>
            <ListBody
              columns={COLUMNS}
              isPending={query.isPending}
              error={query.isError ? query.error : null}
              onRetry={() => void query.refetch()}
              rows={page?.data}
              empty={
                filtered ? (
                  <EmptyState
                    title="No administrators match these filters"
                    action={
                      <Button variant="secondary" onClick={list.reset}>
                        Clear filters
                      </Button>
                    }
                  >
                    Check the spelling, or search by email instead.
                  </EmptyState>
                ) : (
                  <EmptyState title="No administrators yet">
                    Invite someone to give them access to this portal.
                  </EmptyState>
                )
              }
              renderRow={(admin) => {
                const isMe = admin.id === me.id;
                return (
                  <Tr key={admin.id}>
                    <Td>
                      <span className="font-semibold text-ink">{admin.name}</span>
                      {isMe ? <span className="text-ink-muted"> (you)</span> : null}
                      <span className="block text-xs text-ink-muted lg:hidden">{admin.email}</span>
                    </Td>
                    <Td className="hidden lg:table-cell">{admin.email}</Td>
                    <Td>
                      <RoleLabel role={admin.role} />
                    </Td>
                    <Td>
                      <AccountStatus status={admin.status} />
                    </Td>
                    <Td>
                      <SecondFactorStatus
                        enabled={admin.two_factor_enabled}
                        accountActive={admin.status === 'active'}
                      />
                    </Td>
                    <Td className="tabular whitespace-nowrap text-ink-muted">
                      {formatDate(admin.created_at)}
                    </Td>
                    <Td className="text-right">
                      {/* Your own account cannot be deactivated or reset here (API 409). */}
                      {isMe ? null : (
                        <Button
                          variant="secondary"
                          size="sm"
                          aria-label={`Manage ${admin.name}`}
                          onClick={() => setManaging(admin)}
                        >
                          Manage
                        </Button>
                      )}
                    </Td>
                  </Tr>
                );
              }}
            />
          </TBody>
        </Table>
        {page && page.meta.total > 0 ? (
          <Pagination
            page={page.meta.current_page}
            lastPage={page.meta.last_page}
            perPage={page.meta.per_page}
            total={page.meta.total}
            noun="administrators"
            onPageChange={list.setPage}
            className="border-t border-line px-4 py-3"
          />
        ) : null}
      </div>

      <ManageDialog
        admin={managing}
        onClose={() => setManaging(null)}
        onAction={(action) => {
          if (managing) setConfirm({ admin: managing, action });
          setManaging(null);
        }}
      />

      <ConfirmDialog
        open={confirm?.action === 'reset'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Reset ${target?.name ?? ''}'s second factor?`}
        confirmLabel="Reset second factor"
        tone="danger"
        pending={pending}
        onConfirm={run}
      >
        <p>
          {first} is signed out at once. Their old authenticator app and recovery codes stop
          working.
        </p>
        <p>At their next sign-in they set up a new authenticator app with their password.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm?.action === 'deactivate'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Deactivate ${target?.name ?? ''}?`}
        confirmLabel="Deactivate administrator"
        tone="danger"
        pending={pending}
        onConfirm={run}
      >
        <p>
          {first} is signed out at once and cannot sign in. Any password or invitation link they
          have stops working.
        </p>
        <p>Their activity is kept. You can reactivate them later.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm?.action === 'reactivate'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`Reactivate ${target?.name ?? ''}?`}
        confirmLabel="Reactivate administrator"
        pending={pending}
        onConfirm={run}
      >
        <p>{first} can sign in again with their password and authenticator app.</p>
        <p>
          If they never set a password, or their invitation link has stopped working, they can use
          “Forgot password” on the sign-in page.
        </p>
      </ConfirmDialog>
    </>
  );
}
