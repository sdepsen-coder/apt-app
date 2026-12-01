import { useLocalSearchParams } from 'expo-router';

import { AnnouncementDetail } from '@/features/announcements/AnnouncementDetail';

export default function ResidentAnnouncementDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AnnouncementDetail id={id} />;
}
