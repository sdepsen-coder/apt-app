import { useRouter, type Href } from 'expo-router';

import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { toUserMessage } from '@/lib/errors';
import { AnnouncementRow } from './components';
import { useAnnouncements } from './queries';

export function AnnouncementList({
  detailHref,
  newHref,
  withHeader,
}: {
  detailHref: (id: string) => Href;
  newHref?: Href;
  withHeader: boolean;
}) {
  const router = useRouter();
  const list = useAnnouncements();
  return (
    <Screen
      edges={withHeader ? ['left', 'right'] : ['top', 'left', 'right']}
      refreshing={list.isRefetching}
      onRefresh={() => void list.refetch()}
    >
      {newHref ? (
        <Button title="Duyuru oluştur" onPress={() => router.push(newHref)} className="mb-4" />
      ) : null}
      {list.isLoading ? (
        <LoadingView />
      ) : list.isError ? (
        <ErrorState message={toUserMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : (list.data ?? []).length === 0 ? (
        <EmptyState title="Duyuru yok" message="Yönetimin duyuruları burada listelenir." />
      ) : (
        list.data!.map((a) => (
          <AnnouncementRow
            key={a.id}
            announcement={a}
            onPress={() => router.push(detailHref(a.id))}
          />
        ))
      )}
    </Screen>
  );
}
