import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Controls';
import { EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import {
  useMaintenanceStatus,
  useCollectionReport,
  useIncomeExpense,
  useUnpaidUnits,
} from '@/features/reports/queries';
import { useUnits } from '@/features/units/queries';
import { monthStart, shiftMonth, todayIso } from '@/lib/dates';
import { toUserMessage } from '@/lib/errors';
import { formatDate, formatPeriod, formatTRY } from '@/lib/format';
import { STATUS_LABELS } from '@/types/maintenance';
import { MONTH_SHORT, sumYear } from '@/types/reports';
import { unitLabel } from '@/types/units';

function Stepper({
  label,
  onPrev,
  onNext,
}: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <View className="mb-3 flex-row items-center justify-between rounded-xl border border-slate-300 bg-white">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Önceki"
        onPress={onPrev}
        className="min-h-[48px] w-14 items-center justify-center"
      >
        <Text className="text-2xl text-brand-700">‹</Text>
      </Pressable>
      <Text className="text-lg font-semibold text-slate-900">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sonraki"
        onPress={onNext}
        className="min-h-[48px] w-14 items-center justify-center"
      >
        <Text className="text-2xl text-brand-700">›</Text>
      </Pressable>
    </View>
  );
}

function CollectionCard() {
  const [month, setMonth] = useState(monthStart(todayIso()));
  const report = useCollectionReport(month);
  const r = report.data;
  return (
    <Card className="mb-4">
      <CardTitle>Aylık aidat tahsilat oranı</CardTitle>
      <Stepper
        label={formatPeriod(month)}
        onPrev={() => setMonth(shiftMonth(month, -1))}
        onNext={() => setMonth(shiftMonth(month, 1))}
      />
      {report.isLoading ? (
        <LoadingView />
      ) : report.isError || !r ? (
        <ErrorState message={toUserMessage(report.error)} onRetry={() => void report.refetch()} />
      ) : r.periodId === null ? (
        <Text className="text-base text-slate-500">Bu ay için aidat tanımlanmamış.</Text>
      ) : (
        <>
          <Text className="text-4xl font-bold text-slate-900">
            %{String(r.rate).replace('.', ',')}
          </Text>
          <View
            className="my-2 h-3 overflow-hidden rounded-full bg-slate-200"
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(r.rate) }}
          >
            <View
              className="h-full rounded-full bg-brand-600"
              style={{ width: `${Math.min(100, r.rate)}%` }}
            />
          </View>
          <Text className="mb-3 text-base text-slate-600">
            {formatTRY(r.totalCollected)} / {formatTRY(r.totalCharged)}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <Badge tone="success" label={`Ödendi: ${r.unitsPaid}`} />
            <Badge tone="brand" label={`Bildirildi: ${r.unitsReported}`} />
            <Badge tone="neutral" label={`Bekliyor: ${r.unitsPending}`} />
            <Badge tone="danger" label={`Gecikti: ${r.unitsOverdue}`} />
          </View>
        </>
      )}
    </Card>
  );
}

function UnpaidCard() {
  const unpaid = useUnpaidUnits();
  const units = useUnits();
  const names = new Map((units.data ?? []).map((u) => [u.id, unitLabel(u)]));
  return (
    <Card className="mb-4">
      <CardTitle>Açık bakiyesi olan daireler</CardTitle>
      {unpaid.isLoading ? (
        <LoadingView />
      ) : unpaid.isError ? (
        <ErrorState message={toUserMessage(unpaid.error)} onRetry={() => void unpaid.refetch()} />
      ) : (unpaid.data ?? []).length === 0 ? (
        <EmptyState title="Açık bakiyeli daire yok" message="Tüm borçlar ödenmiş görünüyor." />
      ) : (
        unpaid.data!.map((u) => (
          <View
            key={u.unitId}
            className="flex-row items-center justify-between border-t border-slate-100 py-3"
          >
            <View className="flex-1">
              <Text className="text-base font-semibold text-slate-900">
                {names.get(u.unitId) ?? 'Daire'}
              </Text>
              <Text className="text-sm text-slate-500">
                {u.openCount} borç · en eski vade {formatDate(u.oldestDueDate)}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-base font-bold text-slate-900">
                {formatTRY(u.remainingTotal)}
              </Text>
              {u.overdueTotal > 0 ? (
                <Text className="text-sm text-red-700">{formatTRY(u.overdueTotal)} gecikmiş</Text>
              ) : null}
            </View>
          </View>
        ))
      )}
    </Card>
  );
}

function IncomeExpenseCard() {
  const [year, setYear] = useState(new Date().getFullYear());
  const report = useIncomeExpense(year);
  const total = sumYear(report.data ?? []);
  return (
    <Card className="mb-4">
      <CardTitle>Aylık gelir – gider</CardTitle>
      <Stepper
        label={String(year)}
        onPrev={() => setYear(year - 1)}
        onNext={() => setYear(year + 1)}
      />
      {report.isLoading ? (
        <LoadingView />
      ) : report.isError ? (
        <ErrorState message={toUserMessage(report.error)} onRetry={() => void report.refetch()} />
      ) : (
        <View>
          <View className="flex-row pb-2">
            <Text className="w-10 text-sm font-semibold text-slate-500">Ay</Text>
            <Text className="flex-1 text-right text-sm font-semibold text-slate-500">Gelir</Text>
            <Text className="flex-1 text-right text-sm font-semibold text-slate-500">Gider</Text>
            <Text className="flex-1 text-right text-sm font-semibold text-slate-500">Net</Text>
          </View>
          {report.data!.map((m) => {
            const net = Math.round((m.income - m.expense) * 100) / 100;
            const empty = m.income === 0 && m.expense === 0;
            return (
              <View key={m.month} className="flex-row border-t border-slate-100 py-2">
                <Text className="w-10 text-sm text-slate-700">{MONTH_SHORT[m.month - 1]}</Text>
                <Text
                  className={`flex-1 text-right text-sm ${empty ? 'text-slate-300' : 'text-green-700'}`}
                >
                  {formatTRY(m.income)}
                </Text>
                <Text
                  className={`flex-1 text-right text-sm ${empty ? 'text-slate-300' : 'text-red-700'}`}
                >
                  {formatTRY(m.expense)}
                </Text>
                <Text
                  className={`flex-1 text-right text-sm font-semibold ${empty ? 'text-slate-300' : net < 0 ? 'text-red-700' : 'text-slate-900'}`}
                >
                  {formatTRY(net)}
                </Text>
              </View>
            );
          })}
          <View className="flex-row border-t-2 border-slate-300 pt-2">
            <Text className="w-10 text-sm font-bold text-slate-900">Yıl</Text>
            <Text className="flex-1 text-right text-sm font-bold text-green-700">
              {formatTRY(total.income)}
            </Text>
            <Text className="flex-1 text-right text-sm font-bold text-red-700">
              {formatTRY(total.expense)}
            </Text>
            <Text className="flex-1 text-right text-sm font-bold text-slate-900">
              {formatTRY(total.net)}
            </Text>
          </View>
        </View>
      )}
    </Card>
  );
}

function MaintenanceCard() {
  const status = useMaintenanceStatus();
  const rows = status.data ?? [];
  const max = Math.max(1, ...rows.map((r) => r.total));
  const open = rows
    .filter((r) => r.status !== 'completed' && r.status !== 'cancelled')
    .reduce((s, r) => s + r.total, 0);
  return (
    <Card className="mb-4">
      <CardTitle>Arıza durum dağılımı</CardTitle>
      {status.isLoading ? (
        <LoadingView />
      ) : status.isError ? (
        <ErrorState message={toUserMessage(status.error)} onRetry={() => void status.refetch()} />
      ) : (
        <>
          <Text className="mb-3 text-3xl font-bold text-slate-900">{open} açık arıza</Text>
          {rows.map((r) => (
            <View key={r.status} className="mb-2">
              <View className="mb-1 flex-row justify-between">
                <Text className="text-sm text-slate-700">{STATUS_LABELS[r.status]}</Text>
                <Text className="text-sm font-semibold text-slate-900">{r.total}</Text>
              </View>
              <View className="h-2.5 overflow-hidden rounded-full bg-slate-200">
                <View
                  className="h-full rounded-full bg-brand-600"
                  style={{ width: `${(r.total / max) * 100}%` }}
                />
              </View>
            </View>
          ))}
        </>
      )}
    </Card>
  );
}

export default function Reports() {
  return (
    <Screen edges={['left', 'right']}>
      <CollectionCard />
      <UnpaidCard />
      <IncomeExpenseCard />
      <MaintenanceCard />
    </Screen>
  );
}
