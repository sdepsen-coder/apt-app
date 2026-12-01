import { Text, View } from 'react-native';

import { Card, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Controls';
import { Banner } from '@/components/ui/Feedback';
import { RemoteFile } from '@/components/ui/RemoteFile';
import { formatDate, formatDateTime, formatTRY } from '@/lib/format';
import { unitLabel } from '@/types/units';
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, type Payment } from '@/types/finance';

/** Ödeme bilgileri + dekont + makbuz (sakin ve yönetici ortak). */
export function PaymentDetail({ payment: p }: { payment: Payment }) {
  const tone = p.status === 'approved' ? 'success' : p.status === 'rejected' ? 'danger' : 'brand';
  return (
    <>
      <Card className="mb-4">
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-2xl font-bold text-slate-900">{formatTRY(p.amount)}</Text>
          <Badge tone={tone} label={PAYMENT_STATUS_LABELS[p.status]} />
        </View>
        {p.chargeDescription ? (
          <Text className="text-base text-slate-700">{p.chargeDescription}</Text>
        ) : null}
        {p.unit ? <Text className="text-base text-slate-600">{unitLabel(p.unit)}</Text> : null}
        {p.reporterName ? (
          <Text className="text-base text-slate-600">Bildiren: {p.reporterName}</Text>
        ) : null}
        <Text className="mt-1 text-base text-slate-600">
          Ödeme tarihi: {formatDate(p.paymentDate)} · {PAYMENT_METHOD_LABELS[p.method]}
        </Text>
        <Text className="text-sm text-slate-500">Bildirim: {formatDateTime(p.createdAt)}</Text>
        {p.description ? (
          <Text className="mt-2 text-base text-slate-700">“{p.description}”</Text>
        ) : null}
      </Card>

      {p.status === 'approved' ? (
        <Card className="mb-4">
          <CardTitle>Makbuz</CardTitle>
          <Text className="text-lg font-bold text-slate-900">{p.receiptNo}</Text>
          {p.reviewedAt ? (
            <Text className="text-sm text-slate-500">Onay: {formatDateTime(p.reviewedAt)}</Text>
          ) : null}
          {p.reviewNote ? (
            <Text className="mt-1 text-base text-slate-700">Not: {p.reviewNote}</Text>
          ) : null}
          {p.receiptPath ? (
            <View className="mt-3">
              <RemoteFile bucket="payment-receipts" path={p.receiptPath} label="Makbuz" />
            </View>
          ) : null}
        </Card>
      ) : null}
      {p.status === 'rejected' ? (
        <Banner tone="error" message={`Reddedildi: ${p.reviewNote ?? 'Gerekçe belirtilmedi.'}`} />
      ) : null}
      {p.status === 'pending' ? (
        <Banner tone="info" message="Bu ödeme bildirimi yönetici onayını bekliyor." />
      ) : null}

      {p.proofPath ? (
        <Card className="mb-4">
          <CardTitle>Dekont</CardTitle>
          <RemoteFile bucket="payment-proofs" path={p.proofPath} label="Dekont" />
        </Card>
      ) : null}
    </>
  );
}
