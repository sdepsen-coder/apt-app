import { AnnouncementList } from '@/features/announcements/AnnouncementList';

export default function ResidentAnnouncements() {
  return <AnnouncementList withHeader detailHref={(id) => `/(resident)/announcements/${id}`} />;
}
