import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Banner } from '@/components/ui/Feedback';
import { confirm } from '@/components/ui/confirm';
import { AnnouncementDetail } from '@/features/announcements/AnnouncementDetail';
import { useDeleteAnnouncement } from '@/features/announcements/queries';
import { toUserMessage } from '@/lib/errors';

export default function AdminAnnouncementDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const remove = useDeleteAnnouncement();
  const [error, setError] = useState<string | null>(null);
  return (
    <AnnouncementDetail id={id}>
      {() => (
        <>
          {error ? <Banner tone="error" message={error} /> : null}
          <Button
            title="Duyuruyu sil"
            variant="ghost"
            className="mt-4"
            loading={remove.isPending}
            onPress={() =>
              confirm({
                title: 'Duyuru silinsin mi?',
                message: 'Sakinler bu duyuruyu artık göremez. Gönderilen bildirimler silinmez.',
                confirmText: 'Sil',
                destructive: true,
                onConfirm: () => {
                  remove
                    .mutateAsync(id)
                    .then(() => router.back())
                    .catch((e) => setError(toUserMessage(e)));
                },
              })
            }
          />
        </>
      )}
    </AnnouncementDetail>
  );
}
