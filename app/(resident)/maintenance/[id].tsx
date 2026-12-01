import { useLocalSearchParams } from 'expo-router';

import { RequestDetail } from '@/features/maintenance/RequestDetail';

export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RequestDetail id={id} role="resident" />;
}
