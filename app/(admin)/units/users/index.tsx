import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';

import { Badge, ChipGroup, ListRow, SearchInput } from '@/components/ui/Controls';
import { EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { useProfiles, useUnits } from '@/features/units/queries';
import { assignedProfileIds, matchesProfile } from '@/features/units/selectors';
import { ROLE_LABELS } from '@/constants/roles';
import { toUserMessage } from '@/lib/errors';

type Filter = 'all' | 'waiting' | 'resident' | 'admin' | 'vendor' | 'inactive';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Hepsi' },
  { value: 'waiting', label: 'Daire bekleyen' },
  { value: 'resident', label: 'Sakin' },
  { value: 'admin', label: 'Yönetici' },
  { value: 'vendor', label: 'Teknisyen' },
  { value: 'inactive', label: 'Pasif' },
];

export default function UsersIndex() {
  const router = useRouter();
  const profiles = useProfiles();
  const units = useUnits();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const assigned = useMemo(() => assignedProfileIds(units.data ?? []), [units.data]);

  const rows = useMemo(
    () =>
      (profiles.data ?? []).filter((p) => {
        if (!matchesProfile(p, query)) return false;
        switch (filter) {
          case 'waiting':
            return p.role === 'resident' && p.isActive && !assigned.has(p.id);
          case 'inactive':
            return !p.isActive;
          case 'all':
            return true;
          default:
            return p.role === filter;
        }
      }),
    [profiles.data, query, filter, assigned],
  );

  if (profiles.isLoading || units.isLoading) return <LoadingView />;
  if (profiles.isError || units.isError) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState
          message={toUserMessage(profiles.error ?? units.error)}
          onRetry={() => {
            void profiles.refetch();
            void units.refetch();
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen
      edges={['left', 'right']}
      refreshing={profiles.isRefetching}
      onRefresh={() => {
        void profiles.refetch();
        void units.refetch();
      }}
    >
      <SearchInput
        value={query}
        onChangeText={setQuery}
        placeholder="Ad, e-posta veya telefon ara"
      />
      <ChipGroup options={FILTERS} value={filter} onChange={setFilter} />
      {rows.length === 0 ? (
        <EmptyState title="Kullanıcı bulunamadı" message="Filtreyi veya aramayı değiştirin." />
      ) : (
        rows.map((p) => (
          <ListRow
            key={p.id}
            title={p.fullName || '(adsız)'}
            subtitle={[p.email, p.phone].filter(Boolean).join(' · ')}
            onPress={() => router.push(`/(admin)/units/users/${p.id}`)}
            right={
              !p.isActive ? (
                <Badge label="Pasif" />
              ) : p.role === 'resident' && !assigned.has(p.id) ? (
                <Badge tone="warning" label="Daire bekliyor" />
              ) : (
                <Badge
                  tone={p.role === 'resident' ? 'brand' : 'neutral'}
                  label={ROLE_LABELS[p.role]}
                />
              )
            }
          />
        ))
      )}
    </Screen>
  );
}
