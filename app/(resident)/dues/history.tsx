import { useRouter } from 'expo-router';
import { useMemo } from 'react';

import { EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { PaymentRow, unitNameMap } from '@/features/dues/components';
import { usePayments } from '@/features/dues/queries';
import { useUnits } from '@/features/units/queries';
import { toUserMessage } from '@/lib/errors';

/** Kronolojik ödeme geçmişi (en yeni üstte). */
export default function PaymentHistory() {
  const router = useRouter();
  const payments = usePayments();
  const units = useUnits();
  const names = useMemo(() => unitNameMap(units.data), [units.data]);

  if (payments.isLoading) return <LoadingView />;
  if (payments.isError) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState
          message={toUserMessage(payments.error)}
          onRetry={() => void payments.refetch()}
        />
      </Screen>
    );
  }
  const sorted = [...(payments.data ?? [])].sort(
    (a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAt.localeCompare(a.createdAt),
  );

  return (
    <Screen
      edges={['left', 'right']}
      refreshing={payments.isRefetching}
      onRefresh={() => void payments.refetch()}
    >
      {sorted.length === 0 ? (
        <EmptyState
          title="Henüz ödeme yok"
          message="Bildirdiğiniz ödemeler burada tarih sırasıyla listelenir."
        />
      ) : (
        sorted.map((p) => (
          <PaymentRow
            key={p.id}
            payment={p}
            unitName={names.get(p.unitId)}
            onPress={() => router.push(`/(resident)/dues/payment/${p.id}`)}
          />
        ))
      )}
    </Screen>
  );
}
