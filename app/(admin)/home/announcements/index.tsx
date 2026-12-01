import { AnnouncementList } from '@/features/announcements/AnnouncementList';

export default function AdminAnnouncements() {
  return (
    <AnnouncementList
      withHeader
      detailHref={(id) => `/(admin)/home/announcements/${id}`}
      newHref="/(admin)/home/announcements/new"
    />
  );
}
