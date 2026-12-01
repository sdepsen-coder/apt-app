import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Controls';
import { Banner, EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { confirm } from '@/components/ui/confirm';
import {
  useRemoveResident,
  useSetOwner,
  useUnit,
  useUpdateResident,
} from '@/features/units/queries';
import { formatTRY } from '@/lib/format';
import { toUserMessage } from '@/lib/errors';
import { RELATIONSHIP_LABELS, unitLabel } from '@/types/units';

export default function UnitDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const unit = useUnit(id);
  const setOwner = useSetOwner();
  const updateResident = useUpdateResident();
  const removeResident = useRemoveResident();
  const [error, setError] = useState<string | null>(null);

  if (unit.isLoading) return <LoadingView />;
  if (unit.isError || !unit.data) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState message={toUserMessage(unit.error)} onRetry={() => void unit.refetch()} />
      </Screen>
    );
  }
  const u = unit.data;

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(toUserMessage(e));
    }
  };

  return (
    <Screen
      edges={['left', 'right']}
      refreshing={unit.isRefetching}
      onRefresh={() => void unit.refetch()}
    >
      {error ? <Banner tone="error" message={error} /> : null}

      <Card className="mb-4">
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-xl font-bold text-slate-900">{unitLabel(u)}</Text>
          <Badge tone={u.isActive ? 'success' : 'neutral'} label={u.isActive ? 'Aktif' : 'Pasif'} />
        </View>
        <Text className="text-base text-slate-600">
          {[
            u.unitType,
            u.floor !== null ? `${u.floor}. kat` : null,
            u.areaM2 !== null ? `${String(u.areaM2).replace('.', ',')} m²` : null,
          ]
            .filter(Boolean)
            .join(' · ') || 'Ek bilgi girilmemiş'}
        </Text>
        <Text className="mt-1 text-base text-slate-600">
          Aylık aidat:{' '}
          {u.monthlyDuesAmount !== null ? formatTRY(u.monthlyDuesAmount) : 'Apartman varsayılanı'}
        </Text>
        <Button
          title="Daireyi düzenle"
          variant="secondary"
          onPress={() => router.push(`/(admin)/units/${u.id}/edit`)}
          className="mt-3"
        />
      </Card>

      <Card className="mb-4">
        <CardTitle>Malik</CardTitle>
        {u.owner ? (
          <>
            <Text className="text-base font-semibold text-slate-900">
              {u.owner.fullName || u.owner.email}
            </Text>
            {u.owner.phone ? <Text className="text-sm text-slate-500">{u.owner.phone}</Text> : null}
            <View className="mt-3 flex-row gap-2">
              <Button
                title="Değiştir"
                variant="secondary"
                className="flex-1"
                onPress={() => router.push(`/(admin)/units/${u.id}/assign?mode=owner`)}
              />
              <Button
                title="Kaldır"
                variant="ghost"
                className="flex-1"
                loading={setOwner.isPending}
                onPress={() =>
                  confirm({
                    title: 'Malik kaydı kaldırılsın mı?',
                    message:
                      'Kişi sakin olarak bağlı değilse bu dairenin verilerine erişimi kapanır.',
                    confirmText: 'Kaldır',
                    destructive: true,
                    onConfirm: () =>
                      void run(() => setOwner.mutateAsync({ unitId: u.id, profileId: null })),
                  })
                }
              />
            </View>
          </>
        ) : (
          <>
            <Text className="mb-3 text-base text-slate-500">Malik atanmamış.</Text>
            <Button
              title="Malik ata"
              variant="secondary"
              onPress={() => router.push(`/(admin)/units/${u.id}/assign?mode=owner`)}
            />
          </>
        )}
      </Card>

      <View className="mb-2 flex-row items-center justify-between">
        <Text className="text-lg font-bold text-slate-900">Sakinler</Text>
      </View>
      {u.residents.length === 0 ? (
        <EmptyState
          title="Bu dairede kayıtlı sakin yok"
          message="Kayıtlı kullanıcılar arasından sakin atayın."
        />
      ) : (
        u.residents.map((r) => (
          <Card key={r.id} className="mb-2">
            <View className="flex-row items-start justify-between gap-2">
              <View className="flex-1">
                <Text className="text-base font-semibold text-slate-900">
                  {r.profile?.fullName || r.profile?.email || 'Bilinmeyen kullanıcı'}
                </Text>
                <Text className="text-sm text-slate-500">
                  {[RELATIONSHIP_LABELS[r.relationship], r.profile?.phone]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <Badge
                tone={r.isActive ? 'success' : 'neutral'}
                label={r.isActive ? 'Aktif' : 'Pasif'}
              />
            </View>
            <View className="mt-3 flex-row gap-2">
              <Button
                title={r.isActive ? 'Pasife al' : 'Aktif et'}
                variant="secondary"
                className="flex-1"
                loading={updateResident.isPending}
                onPress={() =>
                  r.isActive
                    ? confirm({
                        title: 'Sakin pasife alınsın mı?',
                        message:
                          'Kişi bu dairenin aidat, ödeme ve arıza kayıtlarını artık göremez. Geçmiş kayıtlar silinmez.',
                        confirmText: 'Pasife al',
                        destructive: true,
                        onConfirm: () =>
                          void run(() =>
                            updateResident.mutateAsync({
                              residentId: r.id,
                              patch: { isActive: false },
                            }),
                          ),
                      })
                    : void run(() =>
                        updateResident.mutateAsync({ residentId: r.id, patch: { isActive: true } }),
                      )
                }
              />
              <Button
                title="Çıkar"
                variant="ghost"
                className="flex-1"
                loading={removeResident.isPending}
                onPress={() =>
                  confirm({
                    title: 'Sakin daireden çıkarılsın mı?',
                    message:
                      'Atama kaydı silinir. Geçici olarak erişimi kapatmak için “Pasife al” kullanın.',
                    confirmText: 'Çıkar',
                    destructive: true,
                    onConfirm: () => void run(() => removeResident.mutateAsync(r.id)),
                  })
                }
              />
            </View>
          </Card>
        ))
      )}
      <Button
        title="Sakin ekle"
        onPress={() => router.push(`/(admin)/units/${u.id}/assign?mode=resident`)}
        className="mt-2"
      />
    </Screen>
  );
}
