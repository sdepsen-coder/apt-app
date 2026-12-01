import { useQuery } from '@tanstack/react-query';

import { getSignedUrl, type Bucket } from '@/services/storage.service';

/** Private bucket dosyası için kısa ömürlü bağlantı (4 dk önbellek, 5 dk geçerli). */
export function useSignedUrl(bucket: Bucket, path: string | null | undefined) {
  return useQuery({
    queryKey: ['signed-url', bucket, path],
    queryFn: () => getSignedUrl(bucket, path!),
    enabled: !!path,
    staleTime: 4 * 60_000,
    gcTime: 4 * 60_000,
  });
}
