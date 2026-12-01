import { useLocalSearchParams } from 'expo-router';

import { ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { PaymentDetail } from '@/features/dues/PaymentDetail';
import { usePayment } from '@/features/dues/queries';
import { toUserMessage } from '@/lib/errors';

export default function PaymentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const payment = usePayment(id);
  if (payment.isLoading) return <LoadingView />;
  if (payment.isError || !payment.data) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState message={toUserMessage(payment.error)} onRetry={() => void payment.refetch()} />
      </Screen>
    );
  }
  return (
    <Screen edges={['left', 'right']}>
      <PaymentDetail payment={payment.data} />
    </Screen>
  );
}
