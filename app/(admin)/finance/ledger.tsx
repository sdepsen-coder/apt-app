import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { ListRow } from '@/components/ui/Controls';
import { EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { confirm } from '@/components/ui/confirm';
import { useDeleteIncome, useLedger } from '@/features/finance/queries';
import { summarizeLedger, toLedgerEntries } from '@/features/finance/selectors';
import { monthStart, shiftMonth, todayIso } from '@/lib/dates';
import { toUserMessage } from '@/lib/errors';
import { formatDate, formatPeriod, formatTRY } from '@/lib/format';
import { EXPENSE_CATEGORY_LABELS, INCOME_CATEGORY_LABELS } from '@/types/finance';

export default function Ledger() {
  const router = useRouter();
  const [month, setMonth] = useState(monthStart(todayIso()));
  const ledger = useLedger(month);
  const deleteIncome = useDeleteIncome();

  const summary = useMemo(
    () => summarizeLedger(ledger.data?.expenses ?? [], ledger.data?.incomes ?? []),
    [ledger.data],
  );
  const entries = useMemo(
    () =>
      toLedgerEntries(ledger.data?.expenses ?? [], ledger.data?.incomes ?? [], {
        expense: (e) => e.description || EXPENSE_CATEGORY_LABELS[e.category],
        income: (i) => i.description || INCOME_CATEGORY_LABELS[i.category],
      }),
    [ledger.data],
  );

  return (
    <Screen
      edges={['left', 'right']}
      refreshing={ledger.isRefetching}
      onRefresh={() => void ledger.refetch()}
    >
      <View className="mb-4 flex-row items-center justify-between rounded-xl border border-slate-300 bg-white">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Önceki ay"
          onPress={() => setMonth(shiftMonth(month, -1))}
          className="min-h-[52px] w-14 items-center justify-center"
        >
          <Text className="text-2xl text-brand-700">‹</Text>
        </Pressable>
        <Text className="text-lg font-semibold text-slate-900">{formatPeriod(month)}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sonraki ay"
          onPress={() => setMonth(shiftMonth(month, 1))}
          className="min-h-[52px] w-14 items-center justify-center"
        >
          <Text className="text-2xl text-brand-700">›</Text>
        </Pressable>
      </View>

      <View className="mb-4 flex-row gap-2">
        <Card className="flex-1">
          <Text className="text-sm text-slate-500">Gelir</Text>
          <Text className="text-lg font-bold text-green-700">{formatTRY(summary.income)}</Text>
        </Card>
        <Card className="flex-1">
          <Text className="text-sm text-slate-500">Gider</Text>
          <Text className="text-lg font-bold text-red-700">{formatTRY(summary.expense)}</Text>
        </Card>
        <Card className="flex-1">
          <Text className="text-sm text-slate-500">Net</Text>
          <Text
            className={`text-lg font-bold ${summary.net < 0 ? 'text-red-700' : 'text-slate-900'}`}
          >
            {formatTRY(summary.net)}
          </Text>
        </Card>
      </View>

      {ledger.isLoading ? (
        <LoadingView />
      ) : ledger.isError ? (
        <ErrorState message={toUserMessage(ledger.error)} onRetry={() => void ledger.refetch()} />
      ) : entries.length === 0 ? (
        <EmptyState title="Bu ay kayıt yok" message="Gider veya gelir ekleyerek başlayın." />
      ) : (
        entries.map((en) => (
          <ListRow
            key={`${en.kind}-${en.id}`}
            title={en.label}
            subtitle={`${formatDate(en.date)} · ${en.kind === 'income' ? INCOME_CATEGORY_LABELS[en.income.category] : EXPENSE_CATEGORY_LABELS[en.expense.category]}`}
            onPress={
              en.kind === 'expense'
                ? () => router.push(`/(admin)/finance/expenses/${en.id}`)
                : en.income.relatedPaymentId
                  ? undefined
                  : () =>
                      confirm({
                        title: 'Gelir kaydı silinsin mi?',
                        message: `${en.label} · ${formatTRY(en.amount)}`,
                        confirmText: 'Sil',
                        destructive: true,
                        onConfirm: () => void deleteIncome.mutateAsync(en.id),
                      })
            }
            right={
              <Text
                className={`text-base font-bold ${en.kind === 'income' ? 'text-green-700' : 'text-red-700'}`}
              >
                {en.kind === 'income' ? '+' : '−'}
                {formatTRY(en.amount)}
              </Text>
            }
          />
        ))
      )}
      <Text className="mt-2 text-sm text-slate-500">
        Elle eklenen gelir kayıtlarını silmek için dokunun. Ödeme onayından gelenler silinemez.
      </Text>
    </Screen>
  );
}
