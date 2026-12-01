import { Text, View } from 'react-native';

import { Badge, ListRow } from '@/components/ui/Controls';
import { RemoteFile } from '@/components/ui/RemoteFile';
import { formatDate, formatDateTime } from '@/lib/format';
import { unitLabel } from '@/types/units';
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type MaintenancePriority,
  type MaintenanceRequest,
  type MaintenanceStatus,
  type MaintenanceUpdate,
} from '@/types/maintenance';

const STATUS_TONE: Record<
  MaintenanceStatus,
  'warning' | 'brand' | 'neutral' | 'success' | 'danger'
> = {
  open: 'warning',
  assigned: 'brand',
  in_progress: 'brand',
  completed: 'success',
  cancelled: 'neutral',
};
const PRIORITY_TONE: Record<MaintenancePriority, 'neutral' | 'warning' | 'danger'> = {
  low: 'neutral',
  normal: 'neutral',
  high: 'warning',
  urgent: 'danger',
};

export const StatusBadge = ({ status }: { status: MaintenanceStatus }) => (
  <Badge tone={STATUS_TONE[status]} label={STATUS_LABELS[status]} />
);
export const PriorityBadge = ({ priority }: { priority: MaintenancePriority }) => (
  <Badge tone={PRIORITY_TONE[priority]} label={PRIORITY_LABELS[priority]} />
);

export function RequestRow({
  request: r,
  onPress,
}: {
  request: MaintenanceRequest;
  onPress: () => void;
}) {
  return (
    <ListRow
      title={r.title}
      subtitle={[
        CATEGORY_LABELS[r.category],
        r.unit ? unitLabel(r.unit) : 'Ortak alan',
        formatDate(r.createdAt),
      ].join(' · ')}
      onPress={onPress}
      right={
        <View className="items-end gap-1">
          <StatusBadge status={r.status} />
          {r.priority === 'high' || r.priority === 'urgent' ? (
            <PriorityBadge priority={r.priority} />
          ) : null}
        </View>
      }
    />
  );
}

/** Talep geçmişi: durum değişiklikleri ve yorumlar kronolojik sırada. */
export function Timeline({
  updates,
  myProfileId,
}: {
  updates: MaintenanceUpdate[];
  myProfileId?: string;
}) {
  if (updates.length === 0)
    return <Text className="text-base text-slate-500">Henüz güncelleme yok.</Text>;
  return (
    <View>
      {updates.map((u) => {
        const mine = u.userId === myProfileId;
        return (
          <View key={u.id} className="mb-3 rounded-2xl border border-slate-200 bg-white p-3">
            <View className="mb-1 flex-row items-center justify-between">
              <Text className="text-sm font-semibold text-slate-800">
                {mine ? 'Siz' : (u.authorName ?? 'Yönetim')}
              </Text>
              <Text className="text-xs text-slate-500">{formatDateTime(u.createdAt)}</Text>
            </View>
            {u.status ? <StatusBadge status={u.status} /> : null}
            {u.message ? <Text className="mt-1 text-base text-slate-800">{u.message}</Text> : null}
            {u.photoPath ? (
              <View className="mt-2">
                <RemoteFile bucket="maintenance-photos" path={u.photoPath} label="Fotoğraf" />
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
