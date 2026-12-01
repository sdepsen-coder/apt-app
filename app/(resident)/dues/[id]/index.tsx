import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Controls';
import { Banner, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { PaymentRow, chargeTitle } from '@/features/dues/components';
import { useCharge, usePayments } from '@/features/dues/queries';
import { STATUS_TONE } from '@/features/dues/selectors';
import { useBuilding } from '@/features/units/queries';
import { toUserMessage } from '@/lib/errors';
import { formatDate, formatTRY } from '@/lib/format';
import { formatIban } from '@/lib/iban';
import { CHARGE_STATUS_LABELS } from '@/types/finance';

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row justify-between py-1.5">
      <Text className="text-base text-slate-600">{label}</Text>
      <Text className={`text-base ${strong ? 'font-bold text-slate-900' : 'text-slate-800'}`}>
        {value}
      </Text>
    </View>
  );
}

export default function ChargeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const charge = useCharge(id);
  const payments = usePayments({ chargeId: id });
  const building = useBuilding();
  const [copied, setCopied] = useState(false);

  if (charge.isLoading) return <LoadingView />;
  if (charge.isError || !charge.data) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState message={toUserMessage(charge.error)} onRetry={() => void charge.refetch()} />
      </Screen>
    );
  }
  const c = charge.data;
  const canPay =
    c.displayStatus !== 'approved' && c.displayStatus !== 'payment_reported' && c.remaining > 0;
  const iban = building.data?.iban;

  return (
    <Screen
      edges={['left', 'right']}
      refreshing={charge.isRefetching}
      onRefresh={() => {
        void charge.refetch();
        void payments.refetch();
      }}
    >
      <Card className="mb-4">
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="flex-1 text-xl font-bold text-slate-900">{chargeTitle(c)}</Text>
          <Badge
            tone={STATUS_TONE[c.displayStatus]}
            label={CHARGE_STATUS_LABELS[c.displayStatus]}
          />
        </View>
        <Line label="Tutar" value={formatTRY(c.amount)} />
        {c.lateFee > 0 ? <Line label="Gecikme faizi" value={formatTRY(c.lateFee)} /> : null}
        <Line label="Ödenen" value={formatTRY(c.paidAmount)} />
        <Line label="Kalan" value={formatTRY(c.remaining)} strong />
        <Line label="Son ödeme tarihi" value={formatDate(c.dueDate)} />
      </Card>

      {c.displayStatus === 'payment_reported' ? (
        <Banner
          tone="info"
          message="Ödeme bildiriminiz yönetici onayını bekliyor. Onaylandığında bildirim alacaksınız."
        />
      ) : null}

      {canPay ? (
        <>
          <Card className="mb-4">
            <CardTitle>Havale / EFT bilgileri</CardTitle>
            {iban ? (
              <>
                <Text selectable className="text-base font-semibold text-slate-900">
                  {formatIban(iban)}
                </Text>
                {building.data?.name ? (
                  <Text className="text-sm text-slate-500">Hesap sahibi: {building.data.name}</Text>
                ) : null}
                <Button
                  title={copied ? 'Kopyalandı ✓' : 'IBAN’ı kopyala'}
                  variant="secondary"
                  className="mt-3"
                  onPress={() => {
                    void Clipboard.setStringAsync(iban).then(() => setCopied(true));
                  }}
                />
              </>
            ) : (
              <Text className="text-base text-slate-500">
                Yönetici henüz IBAN bilgisi girmemiş.
              </Text>
            )}
            <Text className="mt-2 text-sm text-slate-500">
              Ödemeyi yaptıktan sonra dekontu yükleyerek bildirin.
            </Text>
          </Card>
          <Button
            title="Ödeme bildir"
            onPress={() => router.push(`/(resident)/dues/${c.id}/pay`)}
            className="mb-4"
          />
        </>
      ) : null}

      <Text className="mb-2 text-lg font-bold text-slate-900">Bu borca ait ödemeler</Text>
      {(payments.data ?? []).length === 0 ? (
        <Text className="text-base text-slate-500">Henüz ödeme bildirimi yok.</Text>
      ) : (
        payments.data!.map((p) => (
          <PaymentRow
            key={p.id}
            payment={p}
            onPress={() => router.push(`/(resident)/dues/payment/${p.id}`)}
          />
        ))
      )}
    </Screen>
  );
}
