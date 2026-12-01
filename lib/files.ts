export const MAX_FILE_BYTES = 10 * 1024 * 1024; // bucket sınırıyla aynı (10 MB)

export interface PickedFile {
  uri: string;
  mimeType: string;
  name: string;
  size?: number;
}

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heic',
  pdf: 'application/pdf',
};

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'application/pdf': 'pdf',
};

export function extOf(nameOrPath: string): string {
  const m = /\.([A-Za-z0-9]+)(?:\?.*)?$/.exec(nameOrPath);
  return m ? m[1]!.toLowerCase() : '';
}

export function mimeFromName(nameOrUri: string): string | null {
  return MIME_BY_EXT[extOf(nameOrUri)] ?? null;
}

export function extFromMime(mime: string): string | null {
  return EXT_BY_MIME[mime.toLowerCase()] ?? null;
}

export const isImageMime = (mime: string) => mime.toLowerCase().startsWith('image/');
export const isImagePath = (path: string) =>
  ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'].includes(extOf(path));

/** Storage yolu: `<kullanıcı-id>/<kayıt-id>/<dosya-id>.<uzantı>` (bkz. 05_storage.sql). */
export function buildStoragePath(
  ownerAuthId: string,
  recordId: string,
  fileId: string,
  mime: string,
): string {
  const ext = extFromMime(mime);
  if (!ext) throw new Error(`Desteklenmeyen dosya türü: ${mime}`);
  return `${ownerAuthId}/${recordId}/${fileId}.${ext}`;
}

/** Seçilen dosyayı doğrular; sorun varsa Türkçe mesaj döner. */
export function validatePickedFile(file: PickedFile, opts: { allowPdf: boolean }): string | null {
  const mime = file.mimeType.toLowerCase();
  if (!extFromMime(mime))
    return 'Bu dosya türü desteklenmiyor. JPG, PNG, WEBP, HEIC veya PDF seçin.';
  if (mime === 'application/pdf' && !opts.allowPdf)
    return 'Bu alanda yalnızca fotoğraf yüklenebilir.';
  if (file.size !== undefined && file.size > MAX_FILE_BYTES)
    return 'Dosya çok büyük. En fazla 10 MB yükleyebilirsiniz.';
  return null;
}
