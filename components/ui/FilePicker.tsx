import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Text, View } from 'react-native';

import { isImageMime, mimeFromName, validatePickedFile, type PickedFile } from '@/lib/files';
import { Button } from './Button';
import { ProgressBar } from './Feedback';

interface FilePickerProps {
  label: string;
  value: PickedFile | null;
  onChange: (file: PickedFile | null) => void;
  /** PDF seçeneğini göster (dekont, fatura, makbuz). Arıza fotoğrafında kapalı. */
  allowPdf?: boolean;
  /** 0–1 arası yükleme ilerlemesi; null ise gösterilmez. */
  progress?: number | null;
  disabled?: boolean;
  error?: string;
}

/** Kamera / galeri / PDF seçici. Seçilen dosya yükleme yapılana kadar yalnızca bellekte tutulur. */
export function FilePicker({
  label,
  value,
  onChange,
  allowPdf = false,
  progress,
  disabled,
  error,
}: FilePickerProps) {
  const [localError, setLocalError] = useState<string | null>(null);

  const accept = (file: PickedFile) => {
    const problem = validatePickedFile(file, { allowPdf });
    setLocalError(problem);
    if (!problem) onChange(file);
  };

  const fromImage = (r: ImagePicker.ImagePickerResult) => {
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    accept({
      uri: a.uri,
      mimeType: a.mimeType ?? mimeFromName(a.fileName ?? a.uri) ?? 'image/jpeg',
      name: a.fileName ?? 'fotograf.jpg',
      size: a.fileSize,
    });
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setLocalError(
        'Kamera izni verilmedi. Ayarlardan izin verebilir veya galeriden seçebilirsiniz.',
      );
      return;
    }
    fromImage(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 }));
  };

  const pickGallery = async () =>
    fromImage(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 }));

  const pickPdf = async () => {
    const r = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
    });
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    accept({ uri: a.uri, mimeType: a.mimeType ?? 'application/pdf', name: a.name, size: a.size });
  };

  const shownError = error ?? localError;
  const uploading = progress !== null && progress !== undefined;

  return (
    <View className="mb-4">
      <Text className="mb-1.5 text-sm font-medium text-slate-700">{label}</Text>

      {value ? (
        <View className="mb-2 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {isImageMime(value.mimeType) ? (
            <Image
              source={{ uri: value.uri }}
              className="h-44 w-full"
              resizeMode="cover"
              accessibilityLabel="Seçilen fotoğraf"
            />
          ) : (
            <View className="p-4">
              <Text className="text-base font-semibold text-slate-900">📄 {value.name}</Text>
              <Text className="text-sm text-slate-500">PDF dosyası</Text>
            </View>
          )}
        </View>
      ) : null}

      {uploading ? <ProgressBar value={progress ?? 0} label="Yükleniyor…" /> : null}

      {!disabled && !uploading ? (
        <View className="gap-2">
          <View className="flex-row gap-2">
            <Button
              title="Fotoğraf çek"
              variant="secondary"
              className="flex-1"
              onPress={() => void takePhoto()}
            />
            <Button
              title="Galeriden seç"
              variant="secondary"
              className="flex-1"
              onPress={() => void pickGallery()}
            />
          </View>
          {allowPdf ? (
            <Button title="PDF seç" variant="secondary" onPress={() => void pickPdf()} />
          ) : null}
          {value ? (
            <Button title="Dosyayı kaldır" variant="ghost" onPress={() => onChange(null)} />
          ) : null}
        </View>
      ) : null}

      {shownError ? (
        <Text className="mt-1 text-sm text-red-600" accessibilityLiveRegion="polite">
          {shownError}
        </Text>
      ) : null}
    </View>
  );
}
