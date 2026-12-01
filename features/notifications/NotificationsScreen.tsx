import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { ListRow } from '@/components/ui/Controls';
import { EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import type { UserRole } from '@/constants/roles';
import { toUserMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { useMarkAllRead, useMarkRead, useNotifications } from './queries';
import { notificationHref } from './routing';

export function NotificationsScreen({
  role,
  withHeader = false,
}: {
  role: UserRole;
  withHeader?: boolean;
}) {
  const router = useRouter();
  const list = useNotifications();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const unread = (list.data ?? []).filter((n) => !n.isRead).length;

  return (
    <Screen
      edges={withHeader ? ['left', 'right'] : ['top', 'left', 'right']}
      refreshing={list.isRefetching}
      onRefresh={() => void list.refetch()}
    >
      {!withHeader ? (
        <Text className="mb-3 text-2xl font-bold text-slate-900">Bildirimler</Text>
      ) : null}
      {unread > 0 ? (
        <Button
          title={`Tümünü okundu say (${unread})`}
          variant="secondary"
          onPress={() => markAll.mutate()}
          loading={markAll.isPending}
          className="mb-3"
        />
      ) : null}
      {list.isLoading ? (
        <LoadingView />
      ) : list.isError ? (
        <ErrorState message={toUserMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : (list.data ?? []).length === 0 ? (
        <EmptyState title="Bildirim yok" message="Yeni gelişmeler burada görünecek." />
      ) : (
        list.data!.map((n) => (
          <ListRow
            key={n.id}
            title={n.title}
            subtitle={[n.body, formatDateTime(n.createdAt)].filter(Boolean).join('\n')}
            right={
              n.isRead ? undefined : (
                <View className="h-3 w-3 rounded-full bg-brand-600" accessibilityLabel="Okunmadı" />
              )
            }
            onPress={() => {
              if (!n.isRead) markRead.mutate(n.id);
              const href = notificationHref(role, n.relatedTable, n.relatedId);
              if (href) router.push(href);
            }}
          />
        ))
      )}
    </Screen>
  );
}
