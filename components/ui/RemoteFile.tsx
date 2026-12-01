import { useState } from 'react';
import { ActivityIndicator, Image, Linking, Text, View } from 'react-native';

import { useSignedUrl } from '@/features/files/useSignedUrl';
import { toUserMessage } from '@/lib/errors';
import { isImagePath } from '@/lib/files';
import type { Bucket } from '@/services/storage.service';
import { Button } from './Button';

/** Private Storage dosyasını (fotoğraf: önizleme, PDF: dış uygulamada aç) gösterir. */
export function RemoteFile({
  bucket,
  path,
  label,
}: {
  bucket: Bucket;
  path: string;
  label: string;
}) {
  const url = useSignedUrl(bucket, path);
  const [failed, setFailed] = useState(false);

  if (url.isLoading) {
    return (
      <View className="h-24 items-center justify-center">
        <ActivityIndicator color="#0f766e" />
      </View>
    );
  }
  if (url.isError || !url.data) {
    return (
      <View className="rounded-xl bg-red-50 p-3">
        <Text className="text-sm text-red-800">{toUserMessage(url.error)}</Text>
        <Button title="Tekrar dene" variant="ghost" onPress={() => void url.refetch()} />
      </View>
    );
  }
  if (isImagePath(path) && !failed) {
    return (
      <View>
        <Image
          source={{ uri: url.data }}
          className="h-64 w-full rounded-xl bg-slate-100"
          resizeMode="contain"
          accessibilityLabel={label}
          onError={() => setFailed(true)}
        />
        <Button
          title="Tam boyutta aç"
          variant="ghost"
          onPress={() => void Linking.openURL(url.data!)}
        />
      </View>
    );
  }
  return (
    <Button
      title={`${label} (aç)`}
      variant="secondary"
      onPress={() => void Linking.openURL(url.data!)}
    />
  );
}
