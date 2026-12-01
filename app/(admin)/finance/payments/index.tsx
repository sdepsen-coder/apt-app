import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';

import { ChipGroup } from '@/components/ui/Controls';
import { EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { PaymentRow, unitNameMap } from '@/features/dues/components';
import { usePayments } from '@/features/dues/queries';
import { useUnits } from '@/features/units/queries';
import { toUserMessage } from '@/lib/errors';
import type { PaymentStatus } from '@/types/finance';

const FILTERS: { value: PaymentStatus; label: string }[] = [
  { value: 'pending', label: 'Bekleyen' },
  { value: 'approved', label: 'Onaylanan' },
  { value: 'rejected', label: 'Reddedilen' },
];

export default function PaymentsAdmin() {
  const router = useRouter();
  const [status, setStatus] = useState<PaymentStatus>('pending');
  const payments = usePayments({ status });
  const units = useUnits();
  const names = useMemo(() => unitNameMap(units.data, true), [units.data]);

  return (
    <Screen
      edges={['left', 'right']}
      refreshing={payments.isRefetching}
      onRefresh={() => void payments.refetch()}
    >
      <ChipGroup options={FILTERS} value={status} onChange={setStatus} />
      {payments.isLoading ? (
        <LoadingView />
      ) : payments.isError ? (
        <ErrorState
          message={toUserMessage(payments.error)}
          onRetry={() => void payments.refetch()}
        />
      ) : (payments.data ?? []).length === 0 ? (
        <EmptyState
          title="Kayıt yok"
          message={
            status === 'pending' ? 'Onay bekleyen ödeme bildirimi yok.' : 'Bu durumda ödeme yok.'
          }
        />
      ) : (
        payments.data!.map((p) => (
          <PaymentRow
            key={p.id}
            payment={p}
            unitName={names.get(p.unitId)}
            showReporter
            onPress={() => router.push(`/(admin)/finance/payments/${p.id}`)}
          />
        ))
      )}
    </Screen>
  );
}
