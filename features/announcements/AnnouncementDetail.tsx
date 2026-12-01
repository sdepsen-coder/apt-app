import { ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { toUserMessage } from '@/lib/errors';
import { AnnouncementBody } from './components';
import { useAnnouncement } from './queries';

export function AnnouncementDetail({
  id,
  children,
}: {
  id: string;
  children?: (a: NonNullable<ReturnType<typeof useAnnouncement>['data']>) => React.ReactNode;
}) {
  const q = useAnnouncement(id);
  if (q.isLoading) return <LoadingView />;
  if (q.isError || !q.data) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState message={toUserMessage(q.error)} onRetry={() => void q.refetch()} />
      </Screen>
    );
  }
  return (
    <Screen edges={['left', 'right']}>
      <AnnouncementBody announcement={q.data} />
      {children?.(q.data)}
    </Screen>
  );
}
