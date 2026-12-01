import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Controls';
import { Banner, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { RemoteFile } from '@/components/ui/RemoteFile';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { confirm } from '@/components/ui/confirm';
import { useDeleteExpense, useDistributeExpense, useExpense } from '@/features/finance/queries';
import { useUnits } from '@/features/units/queries';
import { monthEnd, parseDateInput, todayIso } from '@/lib/dates';
import { toUserMessage } from '@/lib/errors';
import { formatDate, formatDateTime, formatTRY } from '@/lib/format';
import { EXPENSE_CATEGORY_LABELS } from '@/types/finance';

export default function ExpenseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const expense = useExpense(id);
  const units = useUnits();
  const distribute = useDistributeExpense();
  const remove = useDeleteExpense();
  const [due, setDue] = useState(formatDate(monthEnd(todayIso())));
  const [dueError, setDueError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (expense.isLoading) return <LoadingView />;
  if (expense.isError || !expense.data) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState message={toUserMessage(expense.error)} onRetry={() => void expense.refetch()} />
      </Screen>
    );
  }
  const e = expense.data;
  const activeUnits = (units.data ?? []).filter((u) => u.isActive).length;
  const share = activeUnits > 0 ? e.amount / activeUnits : 0;

  const doDistribute = () => {
    const iso = parseDateInput(due);
    if (!iso) return setDueError('Tarihi GG.AA.YYYY biçiminde girin');
    setDueError(undefined);
    confirm({
      title: 'Gider dairelere dağıtılsın mı?',
      message: `${activeUnits} aktif daireye eşit pay (yaklaşık ${formatTRY(share)}) borç olarak yazılır ve sakinlere bildirim gider. Bu işlem geri alınamaz.`,
      confirmText: 'Dağıt',
      onConfirm: () => {
        setError(null);
        distribute
          .mutateAsync({ expenseId: e.id, dueDate: iso })
          .then((n) => setInfo(`${n} daireye borç oluşturuldu.`))
          .catch((err) => setError(toUserMessage(err)));
      },
    });
  };

  return (
    <Screen
      edges={['left', 'right']}
      refreshing={expense.isRefetching}
      onRefresh={() => void expense.refetch()}
    >
      {error ? <Banner tone="error" message={error} /> : null}
      {info ? <Banner tone="success" message={info} /> : null}

      <Card className="mb-4">
        <View className="mb-1 flex-row items-center justify-between">
          <Text className="text-2xl font-bold text-slate-900">{formatTRY(e.amount)}</Text>
          <Badge label={EXPENSE_CATEGORY_LABELS[e.category]} />
        </View>
        <Text className="text-base text-slate-600">{formatDate(e.expenseDate)}</Text>
        {e.description ? (
          <Text className="mt-2 text-base text-slate-800">{e.description}</Text>
        ) : null}
      </Card>

      {e.receiptPath ? (
        <Card className="mb-4">
          <CardTitle>Fatura / fiş</CardTitle>
          <RemoteFile bucket="expense-receipts" path={e.receiptPath} label="Fatura" />
        </Card>
      ) : null}

      <Card className="mb-4">
        <CardTitle>Dairelere dağıtım</CardTitle>
        {e.distributedAt ? (
          <Text className="text-base text-slate-700">
            Bu gider {formatDateTime(e.distributedAt)} tarihinde dairelere eşit olarak dağıtıldı.
          </Text>
        ) : (
          <>
            <Text className="mb-3 text-base text-slate-600">
              Giderin sakinlere yansıtılması gerekiyorsa aktif dairelere eşit pay olarak borç
              yazılır. (m², kişi sayısı ve sayaç bazlı dağıtım ileride eklenecek.)
            </Text>
            <TextField
              label="Pay için son ödeme tarihi"
              value={due}
              onChangeText={setDue}
              error={dueError}
              placeholder="GG.AA.YYYY"
              keyboardType="numbers-and-punctuation"
            />
            <Button title="Eşit dağıt" onPress={doDistribute} loading={distribute.isPending} />
          </>
        )}
      </Card>

      {!e.distributedAt ? (
        <Button
          title="Gideri sil"
          variant="ghost"
          loading={remove.isPending}
          onPress={() =>
            confirm({
              title: 'Gider silinsin mi?',
              message: 'Bu işlem geri alınamaz.',
              confirmText: 'Sil',
              destructive: true,
              onConfirm: () => {
                remove
                  .mutateAsync(e.id)
                  .then(() => router.back())
                  .catch((err) => setError(toUserMessage(err)));
              },
            })
          }
        />
      ) : null}
    </Screen>
  );
}
