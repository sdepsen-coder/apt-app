import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { ChipGroup } from '@/components/ui/Controls';
import { EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { toUserMessage } from '@/lib/errors';
import { STATUS_LABELS, type MaintenanceStatus } from '@/types/maintenance';
import { RequestRow } from './components';
import { useRequests } from './queries';

type Filter = 'active' | 'all' | MaintenanceStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'active', label: 'Devam eden' },
  { value: 'completed', label: STATUS_LABELS.completed },
  { value: 'cancelled', label: STATUS_LABELS.cancelled },
  { value: 'all', label: 'Hepsi' },
];

/** Arıza listesi (sakin / yönetici / teknisyen). Görünürlük RLS ile belirlenir. */
export function RequestList({
  detailHref,
  newHref,
  emptyMessage,
}: {
  detailHref: (id: string) => Href;
  newHref?: Href;
  emptyMessage: string;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('active');
  const requests = useRequests();

  const rows = (requests.data ?? []).filter((r) => {
    if (filter === 'all') return true;
    if (filter === 'active') return r.status !== 'completed' && r.status !== 'cancelled';
    return r.status === filter;
  });

  return (
    <Screen
      edges={['left', 'right']}
      refreshing={requests.isRefetching}
      onRefresh={() => void requests.refetch()}
    >
      {newHref ? (
        <Button title="Yeni arıza bildir" onPress={() => router.push(newHref)} className="mb-4" />
      ) : null}
      <ChipGroup options={FILTERS} value={filter} onChange={setFilter} />
      {requests.isLoading ? (
        <LoadingView />
      ) : requests.isError ? (
        <ErrorState
          message={toUserMessage(requests.error)}
          onRetry={() => void requests.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState title="Talep yok" message={emptyMessage} />
      ) : (
        rows.map((r) => (
          <RequestRow key={r.id} request={r} onPress={() => router.push(detailHref(r.id))} />
        ))
      )}
    </Screen>
  );
}
