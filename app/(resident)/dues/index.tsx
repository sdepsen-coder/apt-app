import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { ChargeRow, unitNameMap } from '@/features/dues/components';
import { useCharges } from '@/features/dues/queries';
import { summarizeCharges } from '@/features/dues/selectors';
import { useUnits } from '@/features/units/queries';
import { todayIso } from '@/lib/dates';
import { toUserMessage } from '@/lib/errors';
import { formatTRY } from '@/lib/format';

export default function DuesIndex() {
  const router = useRouter();
  const charges = useCharges();
  const units = useUnits();
  const summary = useMemo(() => summarizeCharges(charges.data ?? [], todayIso()), [charges.data]);
  const names = useMemo(() => unitNameMap(units.data), [units.data]);

  if (charges.isLoading) return <LoadingView message="Borçlarınız yükleniyor…" />;
  if (charges.isError) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState message={toUserMessage(charges.error)} onRetry={() => void charges.refetch()} />
      </Screen>
    );
  }

  return (
    <Screen
      edges={['left', 'right']}
      refreshing={charges.isRefetching}
      onRefresh={() => {
        void charges.refetch();
        void units.refetch();
      }}
    >
      <Card className="mb-4">
        <CardTitle>Toplam açık borç</CardTitle>
        <Text className="text-3xl font-bold text-slate-900">{formatTRY(summary.totalOpen)}</Text>
        {summary.overdueCount > 0 ? (
          <Text className="mt-1 text-base text-red-700">
            {summary.overdueCount} borç gecikmiş ({formatTRY(summary.overdue)})
          </Text>
        ) : null}
        {summary.awaitingApproval > 0 ? (
          <Text className="mt-1 text-base text-brand-700">
            {formatTRY(summary.awaitingApproval)} için ödeme bildirimi onay bekliyor
          </Text>
        ) : null}
      </Card>

      <Text className="mb-2 text-lg font-bold text-slate-900">Ödenecekler</Text>
      {summary.open.length === 0 ? (
        <EmptyState
          title="Açık borcunuz yok"
          message="Tüm aidat ve borçlarınız ödenmiş görünüyor."
        />
      ) : (
        summary.open.map((c) => (
          <ChargeRow
            key={c.id}
            charge={c}
            unitName={names.get(c.unitId)}
            onPress={() => router.push(`/(resident)/dues/${c.id}`)}
          />
        ))
      )}

      <View className="mt-4 flex-row gap-2">
        <Button
          title="Ödeme geçmişi"
          variant="secondary"
          className="flex-1"
          onPress={() => router.push('/(resident)/dues/history')}
        />
      </View>

      {summary.paid.length > 0 ? (
        <>
          <Text className="mb-2 mt-6 text-lg font-bold text-slate-900">Ödenmiş</Text>
          {summary.paid.map((c) => (
            <ChargeRow
              key={c.id}
              charge={c}
              unitName={names.get(c.unitId)}
              onPress={() => router.push(`/(resident)/dues/${c.id}`)}
            />
          ))}
        </>
      ) : null}
    </Screen>
  );
}
