import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Badge, ListRow, SearchInput } from '@/components/ui/Controls';
import { Banner, EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { useBuilding, useProfiles, useUnits } from '@/features/units/queries';
import { assignedProfileIds } from '@/features/units/selectors';
import { toUserMessage } from '@/lib/errors';
import { unitLabel } from '@/types/units';

export default function UnitsIndex() {
  const router = useRouter();
  const units = useUnits();
  const building = useBuilding();
  const profiles = useProfiles();
  const [query, setQuery] = useState('');

  const waitingCount = useMemo(() => {
    if (!units.data || !profiles.data) return 0;
    const assigned = assignedProfileIds(units.data);
    return profiles.data.filter((p) => p.role === 'resident' && p.isActive && !assigned.has(p.id))
      .length;
  }, [units.data, profiles.data]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr');
    if (!units.data) return [];
    if (!q) return units.data;
    return units.data.filter((u) =>
      [
        unitLabel(u),
        u.unitType ?? '',
        u.owner?.fullName ?? '',
        ...u.residents.map((r) => r.profile?.fullName ?? ''),
      ]
        .join(' ')
        .toLocaleLowerCase('tr')
        .includes(q),
    );
  }, [units.data, query]);

  if (units.isLoading || building.isLoading) return <LoadingView message="Daireler yükleniyor…" />;
  if (units.isError) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState message={toUserMessage(units.error)} onRetry={() => void units.refetch()} />
      </Screen>
    );
  }

  const noBuilding = !building.data;

  return (
    <Screen
      edges={['left', 'right']}
      refreshing={units.isRefetching}
      onRefresh={() => {
        void units.refetch();
        void profiles.refetch();
        void building.refetch();
      }}
    >
      <View className="mb-4 gap-2">
        <ListRow
          title="Apartman bilgileri"
          subtitle={building.data ? building.data.name : 'Henüz girilmedi'}
          onPress={() => router.push('/(admin)/units/building')}
          right={<Text className="text-2xl text-slate-400">›</Text>}
        />
        <ListRow
          title="Kullanıcılar"
          subtitle="Rol ve daire atamaları"
          onPress={() => router.push('/(admin)/units/users')}
          right={
            waitingCount > 0 ? (
              <Badge tone="warning" label={`${waitingCount} daire bekliyor`} />
            ) : (
              <Text className="text-2xl text-slate-400">›</Text>
            )
          }
        />
      </View>

      {noBuilding ? (
        <Banner tone="info" message="Daire ekleyebilmek için önce apartman bilgilerini girin." />
      ) : (
        <Button
          title="Daire ekle"
          onPress={() => router.push('/(admin)/units/new')}
          className="mb-4"
        />
      )}

      <SearchInput value={query} onChangeText={setQuery} placeholder="Daire, tip veya kişi ara" />

      {units.data && units.data.length === 0 ? (
        <EmptyState
          title="Henüz daire yok"
          message="“Daire ekle” ile apartmandaki daireleri tanımlayın."
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="Sonuç bulunamadı" message="Aramanızı değiştirip tekrar deneyin." />
      ) : (
        filtered.map((u) => {
          const activeResidents = u.residents.filter((r) => r.isActive);
          const who = u.owner?.fullName ?? activeResidents[0]?.profile?.fullName;
          return (
            <ListRow
              key={u.id}
              title={unitLabel(u)}
              subtitle={[u.unitType, u.floor !== null ? `${u.floor}. kat` : null, who]
                .filter(Boolean)
                .join(' · ')}
              onPress={() => router.push(`/(admin)/units/${u.id}`)}
              right={
                !u.isActive ? (
                  <Badge label="Pasif" />
                ) : activeResidents.length === 0 && !u.owner ? (
                  <Badge tone="warning" label="Boş" />
                ) : (
                  <Badge tone="brand" label={`${activeResidents.length} sakin`} />
                )
              }
            />
          );
        })
      )}
    </Screen>
  );
}
