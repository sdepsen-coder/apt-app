import { useMemo, useState } from 'react';
import { Text } from 'react-native';

import { Card, CardTitle } from '@/components/ui/Card';
import { ChipGroup } from '@/components/ui/Controls';
import { EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { ChargeRow } from '@/features/dues/components';
import { usePeriodCharges, usePeriods } from '@/features/dues/queries';
import { useUnits } from '@/features/units/queries';
import { toUserMessage } from '@/lib/errors';
import { formatPeriod, formatTRY } from '@/lib/format';
import { unitLabel } from '@/types/units';

/** Seçilen dönemde tüm dairelerin tahsilat durumu. */
export default function Collections() {
  const periods = usePeriods();
  const units = useUnits();
  const [selected, setSelected] = useState<string | undefined>();
  const periodId = selected ?? periods.data?.[0]?.id;
  const charges = usePeriodCharges(periodId);

  const names = useMemo(
    () => new Map((units.data ?? []).map((u) => [u.id, unitLabel(u)])),
    [units.data],
  );
  const totals = useMemo(() => {
    const list = charges.data ?? [];
    const charged = list.reduce((s, c) => s + c.amount, 0);
    const collected = list.reduce((s, c) => s + Math.min(c.paidAmount, c.amount), 0);
    return {
      charged,
      collected,
      rate: charged > 0 ? Math.round((collected / charged) * 1000) / 10 : 0,
    };
  }, [charges.data]);
  const rows = useMemo(
    () =>
      [...(charges.data ?? [])].sort((a, b) =>
        (names.get(a.unitId) ?? '').localeCompare(names.get(b.unitId) ?? '', 'tr', {
          numeric: true,
        }),
      ),
    [charges.data, names],
  );

  if (periods.isLoading || units.isLoading) return <LoadingView />;
  if (periods.isError) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState message={toUserMessage(periods.error)} onRetry={() => void periods.refetch()} />
      </Screen>
    );
  }
  if ((periods.data ?? []).length === 0) {
    return (
      <Screen edges={['left', 'right']}>
        <EmptyState
          title="Henüz aidat tanımlanmamış"
          message="“Aidat tanımla” ile ilk dönemi oluşturun."
        />
      </Screen>
    );
  }

  return (
    <Screen
      edges={['left', 'right']}
      refreshing={charges.isRefetching}
      onRefresh={() => void charges.refetch()}
    >
      <ChipGroup
        options={periods
          .data!.slice(0, 12)
          .map((p) => ({ value: p.id, label: formatPeriod(p.period) }))}
        value={periodId ?? ''}
        onChange={setSelected}
      />
      <Card className="mb-4">
        <CardTitle>Tahsilat oranı</CardTitle>
        <Text className="text-3xl font-bold text-slate-900">
          %{String(totals.rate).replace('.', ',')}
        </Text>
        <Text className="text-base text-slate-600">
          {formatTRY(totals.collected)} / {formatTRY(totals.charged)}
        </Text>
      </Card>
      {charges.isLoading ? (
        <LoadingView />
      ) : (
        rows.map((c) => <ChargeRow key={c.id} charge={c} unitName={names.get(c.unitId)} />)
      )}
    </Screen>
  );
}
