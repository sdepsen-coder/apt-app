import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Banner, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { confirm } from '@/components/ui/confirm';
import { useGeneratePeriod, usePeriods } from '@/features/dues/queries';
import { useBuilding, useUnits } from '@/features/units/queries';
import { monthEnd, monthStart, parseDateInput, shiftMonth, todayIso } from '@/lib/dates';
import { toUserMessage } from '@/lib/errors';
import { formatDate, formatPeriod, formatTRY } from '@/lib/format';

/** Aylık aidat tahakkuku: apartmandaki her aktif daire için borç üretir. */
export default function NewPeriod() {
  const router = useRouter();
  const building = useBuilding();
  const units = useUnits();
  const periods = usePeriods();
  const generate = useGeneratePeriod();

  const [period, setPeriod] = useState(monthStart(todayIso()));
  const [dueText, setDueText] = useState(formatDate(monthEnd(todayIso())));
  const [dueError, setDueError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  const exists = periods.data?.some((p) => p.period === period) ?? false;
  const preview = useMemo(() => {
    const b = building.data;
    const active = (units.data ?? []).filter((u) => u.isActive);
    if (!b) return { count: 0, total: 0 };
    const amounts = active
      .map((u) => u.monthlyDuesAmount ?? b.defaultMonthlyDues)
      .filter((a) => a > 0);
    return { count: amounts.length, total: amounts.reduce((s, a) => s + a, 0) };
  }, [building.data, units.data]);

  if (building.isLoading || units.isLoading || periods.isLoading) return <LoadingView />;
  if (!building.data) {
    return (
      <Screen edges={['left', 'right']}>
        <Banner tone="info" message="Önce Daireler sekmesinden apartman bilgilerini girin." />
      </Screen>
    );
  }
  const buildingId = building.data.id;

  const changeMonth = (delta: number) => {
    const next = shiftMonth(period, delta);
    setPeriod(next);
    setDueText(formatDate(monthEnd(next)));
  };

  const submit = () => {
    const due = parseDateInput(dueText);
    if (!due) return setDueError('Tarihi GG.AA.YYYY biçiminde girin (örn. 31.12.2026)');
    if (due < period) return setDueError('Son ödeme tarihi dönem başından önce olamaz');
    setDueError(undefined);
    confirm({
      title: `${formatPeriod(period)} aidatı oluşturulsun mu?`,
      message: `${preview.count} daire için toplam ${formatTRY(preview.total)} tahakkuk edecek ve sakinlere bildirim gidecek.`,
      confirmText: 'Oluştur',
      onConfirm: () => {
        setError(null);
        generate
          .mutateAsync({ buildingId, period, dueDate: due })
          .then(() => router.replace('/(admin)/finance/dues/collections'))
          .catch((e) => setError(toUserMessage(e)));
      },
    });
  };

  return (
    <Screen edges={['left', 'right']}>
      {error ? <Banner tone="error" message={error} /> : null}

      <Text className="mb-1.5 text-sm font-medium text-slate-700">Dönem</Text>
      <View className="mb-4 flex-row items-center justify-between rounded-xl border border-slate-300 bg-white">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Önceki ay"
          onPress={() => changeMonth(-1)}
          className="min-h-[52px] w-14 items-center justify-center"
        >
          <Text className="text-2xl text-brand-700">‹</Text>
        </Pressable>
        <Text className="text-lg font-semibold text-slate-900">{formatPeriod(period)}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sonraki ay"
          onPress={() => changeMonth(1)}
          className="min-h-[52px] w-14 items-center justify-center"
        >
          <Text className="text-2xl text-brand-700">›</Text>
        </Pressable>
      </View>

      <TextField
        label="Son ödeme tarihi"
        value={dueText}
        onChangeText={setDueText}
        error={dueError}
        placeholder="GG.AA.YYYY"
        keyboardType="numbers-and-punctuation"
      />

      <Card className="mb-4">
        <Text className="text-base text-slate-700">
          Varsayılan aidat:{' '}
          <Text className="font-bold">{formatTRY(building.data.defaultMonthlyDues)}</Text>
        </Text>
        <Text className="mt-1 text-base text-slate-700">
          Tahakkuk edecek:{' '}
          <Text className="font-bold">
            {preview.count} daire · {formatTRY(preview.total)}
          </Text>
        </Text>
        <Text className="mt-1 text-sm text-slate-500">
          Daireye özel tutar girilmişse o tutar uygulanır. Pasif daireler dahil edilmez.
        </Text>
      </Card>

      {exists ? <Banner tone="error" message="Bu dönem için aidat zaten tanımlanmış." /> : null}
      <Button
        title="Aidatı oluştur"
        onPress={submit}
        loading={generate.isPending}
        disabled={exists || preview.count === 0}
      />
    </Screen>
  );
}
