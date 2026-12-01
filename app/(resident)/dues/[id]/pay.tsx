import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Text } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Banner, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { FilePicker } from '@/components/ui/FilePicker';
import { Screen } from '@/components/ui/Screen';
import { FormTextField } from '@/components/ui/TextField';
import { chargeTitle } from '@/features/dues/components';
import { paymentFormSchema, type PaymentFormValues } from '@/features/dues/paymentForm';
import { useCharge, useReportPayment } from '@/features/dues/queries';
import { parseDateInput, todayIso } from '@/lib/dates';
import { toUserMessage } from '@/lib/errors';
import type { PickedFile } from '@/lib/files';
import { formatDate, formatTRY, parseMoneyInput } from '@/lib/format';

export default function ReportPayment() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const charge = useCharge(id);
  const report = useReportPayment();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [fileError, setFileError] = useState<string | undefined>();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const remaining = charge.data?.remaining ?? 0;
  const schema = useMemo(() => paymentFormSchema(remaining), [remaining]);
  const { control, handleSubmit } = useForm<PaymentFormValues>({
    resolver: zodResolver(schema),
    values: {
      amount: String(remaining).replace('.', ','),
      paymentDate: formatDate(todayIso()),
      description: '',
    },
  });

  if (charge.isLoading) return <LoadingView />;
  if (charge.isError || !charge.data) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState message={toUserMessage(charge.error)} onRetry={() => void charge.refetch()} />
      </Screen>
    );
  }
  const c = charge.data;

  const submit = handleSubmit(async (v) => {
    setError(null);
    if (!file) {
      setFileError('Lütfen dekont fotoğrafı veya PDF ekleyin.');
      return;
    }
    setFileError(undefined);
    try {
      await report.mutateAsync({
        unitId: c.unitId,
        chargeId: c.id,
        amount: parseMoneyInput(v.amount) ?? 0,
        paymentDate: parseDateInput(v.paymentDate)!,
        description: v.description || null,
        file,
        onProgress: setProgress,
      });
      router.replace(`/(resident)/dues/${c.id}`);
    } catch (e) {
      setProgress(null);
      setError(toUserMessage(e));
    }
  });

  const busy = report.isPending;

  return (
    <Screen edges={['left', 'right']}>
      <Text className="mb-1 text-xl font-bold text-slate-900">{chargeTitle(c)}</Text>
      <Text className="mb-4 text-base text-slate-500">Kalan borç: {formatTRY(c.remaining)}</Text>

      {error ? <Banner tone="error" message={error} /> : null}

      <FormTextField
        control={control}
        name="amount"
        label="Ödenen tutar (₺)"
        keyboardType="decimal-pad"
        editable={!busy}
        hint="Kısmi ödeme yaptıysanız yalnızca ödediğiniz tutarı girin."
      />
      <FormTextField
        control={control}
        name="paymentDate"
        label="Ödeme tarihi"
        placeholder="GG.AA.YYYY"
        keyboardType="numbers-and-punctuation"
        editable={!busy}
      />
      <FormTextField
        control={control}
        name="description"
        label="Açıklama (opsiyonel)"
        placeholder="Havale açıklaması, banka vb."
        multiline
        editable={!busy}
      />

      <FilePicker
        label="Dekont (fotoğraf veya PDF)"
        allowPdf
        value={file}
        onChange={(f) => {
          setFile(f);
          setFileError(undefined);
        }}
        progress={busy ? (progress ?? 0) : null}
        disabled={busy}
        error={fileError}
      />

      <Button title="Ödemeyi bildir" onPress={() => void submit()} loading={busy} />
    </Screen>
  );
}
