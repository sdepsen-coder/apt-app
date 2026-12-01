import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { Banner, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { FilePicker } from '@/components/ui/FilePicker';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { confirm } from '@/components/ui/confirm';
import { PaymentDetail } from '@/features/dues/PaymentDetail';
import { usePayment, useReviewPayment } from '@/features/dues/queries';
import { toUserMessage } from '@/lib/errors';
import type { PickedFile } from '@/lib/files';

export default function PaymentReview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const payment = usePayment(id);
  const review = useReviewPayment();
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | undefined>();
  const [receipt, setReceipt] = useState<PickedFile | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (payment.isLoading) return <LoadingView />;
  if (payment.isError || !payment.data) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState message={toUserMessage(payment.error)} onRetry={() => void payment.refetch()} />
      </Screen>
    );
  }
  const p = payment.data;

  const run = async (approve: boolean) => {
    setError(null);
    try {
      await review.mutateAsync({
        paymentId: p.id,
        approve,
        note: note.trim() || null,
        receiptFile: approve ? receipt : null,
        onProgress: setProgress,
      });
      router.back();
    } catch (e) {
      setProgress(null);
      setError(toUserMessage(e));
    }
  };

  const approve = () =>
    confirm({
      title: 'Ödeme onaylansın mı?',
      message: 'Borç bakiyesi güncellenir, makbuz numarası oluşturulur ve gelir kaydı eklenir.',
      confirmText: 'Onayla',
      onConfirm: () => void run(true),
    });

  const reject = () => {
    if (!note.trim()) {
      setNoteError('Reddetme gerekçesi zorunludur.');
      return;
    }
    setNoteError(undefined);
    confirm({
      title: 'Ödeme reddedilsin mi?',
      message: 'Gerekçe sakine bildirim olarak gönderilir.',
      confirmText: 'Reddet',
      destructive: true,
      onConfirm: () => void run(false),
    });
  };

  return (
    <Screen edges={['left', 'right']}>
      {error ? <Banner tone="error" message={error} /> : null}
      <PaymentDetail payment={p} />

      {p.status === 'pending' ? (
        <Card>
          <CardTitle>Karar</CardTitle>
          <TextField
            label="Not / red gerekçesi"
            value={note}
            onChangeText={(t) => {
              setNote(t);
              setNoteError(undefined);
            }}
            error={noteError}
            hint="Onayda opsiyonel, reddetmede zorunludur."
            multiline
            editable={!review.isPending}
          />
          <FilePicker
            label="Makbuz dosyası (opsiyonel)"
            allowPdf
            value={receipt}
            onChange={setReceipt}
            progress={review.isPending && receipt ? (progress ?? 0) : null}
            disabled={review.isPending}
          />
          <Button title="Onayla" onPress={approve} loading={review.isPending} className="mb-2" />
          <Button title="Reddet" variant="danger" onPress={reject} disabled={review.isPending} />
        </Card>
      ) : null}
    </Screen>
  );
}
