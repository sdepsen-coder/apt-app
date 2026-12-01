import { env } from '@/lib/env';
import { AppError, toUserMessage } from '@/lib/errors';
import { buildStoragePath, type PickedFile } from '@/lib/files';
import { supabase } from '@/lib/supabase';

export type Bucket =
  'payment-proofs' | 'payment-receipts' | 'expense-receipts' | 'maintenance-photos';

function uploadErrorMessage(status: number): string {
  if (status === 401 || status === 403) return 'Bu dosyayı yüklemeye yetkiniz yok.';
  if (status === 413) return 'Dosya çok büyük. En fazla 10 MB yükleyebilirsiniz.';
  if (status === 415 || status === 400) return 'Bu dosya türü desteklenmiyor.';
  return 'Dosya yüklenemedi. Lütfen tekrar deneyin.';
}

/**
 * Dosyayı Storage'a yükler ve yolunu döner. supabase-js yükleme ilerlemesi vermediği için
 * Storage REST uç noktasına XMLHttpRequest ile (kullanıcı JWT'siyle, RLS geçerli) gönderilir.
 */
export async function uploadFile(params: {
  bucket: Bucket;
  recordId: string;
  fileId: string;
  file: PickedFile;
  onProgress?: (fraction: number) => void;
}): Promise<string> {
  const { bucket, recordId, fileId, file, onProgress } = params;

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token || !data.session)
    throw new AppError('Oturumunuzun süresi dolmuş. Lütfen tekrar giriş yapın.');
  // İlk klasör her zaman yükleyenin auth.uid()'si olmalıdır (Storage RLS)
  const path = buildStoragePath(data.session.user.id, recordId, fileId, file.mimeType);

  let body: Blob;
  try {
    body = await (await fetch(file.uri)).blob();
  } catch (e) {
    throw new AppError('Dosya okunamadı. Lütfen dosyayı yeniden seçin.', e);
  }

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${env.supabaseUrl}/storage/v1/object/${bucket}/${path}`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('apikey', env.supabaseAnonKey);
    xhr.setRequestHeader('Content-Type', file.mimeType);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.setRequestHeader('cache-control', 'max-age=3600');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1);
        resolve();
      } else {
        reject(
          new AppError(uploadErrorMessage(xhr.status), {
            status: xhr.status,
            body: xhr.responseText,
          }),
        );
      }
    };
    xhr.onerror = () =>
      reject(
        new AppError('İnternet bağlantısı kurulamadı. Bağlantınızı kontrol edip tekrar deneyin.'),
      );
    xhr.ontimeout = () =>
      reject(new AppError('Yükleme zaman aşımına uğradı. Lütfen tekrar deneyin.'));
    xhr.timeout = 120_000;
    xhr.send(body);
  });

  return path;
}

/** Kısa ömürlü (varsayılan 5 dk) görüntüleme bağlantısı. */
export async function getSignedUrl(bucket: Bucket, path: string, expiresIn = 300): Promise<string> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn);
  if (error || !data) throw new AppError(toUserMessage(error), error);
  return data.signedUrl;
}

/** Yarım kalan yüklemeyi temizler; hata sessizce yutulur. */
export async function removeFile(bucket: Bucket, path: string): Promise<void> {
  await supabase.storage
    .from(bucket)
    .remove([path])
    .catch(() => undefined);
}
