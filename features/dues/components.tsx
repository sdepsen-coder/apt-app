import { Text, View } from 'react-native';

import { Badge, ListRow } from '@/components/ui/Controls';
import { formatDate, formatPeriod, formatTRY } from '@/lib/format';
import { unitLabel, type Unit } from '@/types/units';
import {
  CHARGE_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type Charge,
  type Payment,
  type PaymentStatus,
} from '@/types/finance';
import { STATUS_TONE } from './selectors';

export function chargeTitle(c: Charge): string {
  if (c.description) return c.description;
  return c.chargeType === 'dues' ? `${formatPeriod(c.dueDate)} aidatı` : 'Ek borç';
}

export function ChargeRow({
  charge,
  unitName,
  onPress,
}: {
  charge: Charge;
  unitName?: string;
  onPress?: () => void;
}) {
  const paid = charge.displayStatus === 'approved';
  return (
    <ListRow
      title={chargeTitle(charge)}
      subtitle={[unitName, `Son ödeme: ${formatDate(charge.dueDate)}`].filter(Boolean).join(' · ')}
      onPress={onPress}
      right={
        <View className="items-end gap-1">
          <Text className={`text-base font-bold ${paid ? 'text-slate-500' : 'text-slate-900'}`}>
            {formatTRY(paid ? charge.amount + charge.lateFee : charge.remaining)}
          </Text>
          <Badge
            tone={STATUS_TONE[charge.displayStatus]}
            label={CHARGE_STATUS_LABELS[charge.displayStatus]}
          />
        </View>
      }
    />
  );
}

const PAYMENT_TONE: Record<PaymentStatus, 'brand' | 'success' | 'danger'> = {
  pending: 'brand',
  approved: 'success',
  rejected: 'danger',
};

export function PaymentRow({
  payment,
  unitName,
  showReporter,
  onPress,
}: {
  payment: Payment;
  unitName?: string;
  showReporter?: boolean;
  onPress?: () => void;
}) {
  return (
    <ListRow
      title={payment.chargeDescription ?? 'Ödeme'}
      subtitle={[
        formatDate(payment.paymentDate),
        unitName,
        showReporter ? payment.reporterName : null,
        payment.receiptNo,
      ]
        .filter(Boolean)
        .join(' · ')}
      onPress={onPress}
      right={
        <View className="items-end gap-1">
          <Text className="text-base font-bold text-slate-900">{formatTRY(payment.amount)}</Text>
          <Badge
            tone={PAYMENT_TONE[payment.status]}
            label={PAYMENT_STATUS_LABELS[payment.status]}
          />
        </View>
      }
    />
  );
}

/** unitId → "A Blok Daire 3" (yalnızca birden fazla daire varsa etiket gösterilir). */
export function unitNameMap(
  units: Unit[] | undefined,
  always = false,
): Map<string, string | undefined> {
  const map = new Map<string, string | undefined>();
  for (const u of units ?? [])
    map.set(u.id, always || (units?.length ?? 0) > 1 ? unitLabel(u) : undefined);
  return map;
}
