import { Text, View } from 'react-native';

import { Badge, ListRow } from '@/components/ui/Controls';
import { Card } from '@/components/ui/Card';
import { formatDate } from '@/lib/format';
import { isScheduled } from './publish';
import { IMPORTANCE_LABELS, type Announcement, type Importance } from '@/types/announcements';

const TONE: Record<Importance, 'neutral' | 'warning' | 'danger'> = {
  normal: 'neutral',
  important: 'warning',
  urgent: 'danger',
};

export const ImportanceBadge = ({ importance }: { importance: Importance }) => (
  <Badge tone={TONE[importance]} label={IMPORTANCE_LABELS[importance]} />
);

export function AnnouncementRow({
  announcement: a,
  onPress,
}: {
  announcement: Announcement;
  onPress: () => void;
}) {
  const scheduled = isScheduled(a.publishedAt);
  return (
    <ListRow
      title={a.title}
      subtitle={`${formatDate(a.publishedAt)}${scheduled ? ' · planlandı' : ''}`}
      onPress={onPress}
      right={a.importance !== 'normal' ? <ImportanceBadge importance={a.importance} /> : undefined}
    />
  );
}

export function AnnouncementBody({ announcement: a }: { announcement: Announcement }) {
  return (
    <Card>
      <View className="mb-2 flex-row items-center justify-between gap-2">
        <Text className="text-sm text-slate-500">{formatDate(a.publishedAt)}</Text>
        <ImportanceBadge importance={a.importance} />
      </View>
      <Text className="mb-3 text-2xl font-bold text-slate-900">{a.title}</Text>
      <Text className="text-base leading-6 text-slate-800">{a.body}</Text>
    </Card>
  );
}
