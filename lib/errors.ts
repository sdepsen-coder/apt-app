/** Kullanıcıya gösterilebilir (Türkçe) mesaj taşıyan hata. Service katmanı bunu fırlatır. */
export class AppError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause });
    this.name = 'AppError';
  }
}

interface ErrorLike {
  message?: string;
  code?: string;
  status?: number;
  name?: string;
}

const FALLBACK = 'Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.';

const AUTH_CODES: Record<string, string> = {
  invalid_credentials: 'E-posta veya şifre hatalı.',
  email_not_confirmed: 'E-posta adresiniz henüz doğrulanmamış. Lütfen gelen kutunuzu kontrol edin.',
  user_already_exists: 'Bu e-posta adresiyle zaten bir hesap var.',
  email_exists: 'Bu e-posta adresiyle zaten bir hesap var.',
  weak_password: 'Şifre çok zayıf. En az 8 karakter, bir harf ve bir rakam kullanın.',
  same_password: 'Yeni şifre eskisinden farklı olmalıdır.',
  over_request_rate_limit: 'Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar deneyin.',
  over_email_send_rate_limit: 'Çok sık e-posta istendi. Lütfen birkaç dakika sonra tekrar deneyin.',
  signup_disabled: 'Yeni kayıtlar şu anda kapalı.',
  user_banned: 'Hesabınız askıya alınmış. Lütfen yönetici ile iletişime geçin.',
  otp_expired: 'Bağlantının süresi dolmuş. Lütfen yeni bir şifre sıfırlama isteği gönderin.',
  flow_state_not_found: 'Bağlantı geçersiz veya daha önce kullanılmış. Lütfen yeniden deneyin.',
  flow_state_expired: 'Bağlantının süresi dolmuş. Lütfen yeni bir şifre sıfırlama isteği gönderin.',
  session_not_found: 'Oturumunuzun süresi dolmuş. Lütfen tekrar giriş yapın.',
};

const NETWORK_PATTERN =
  /network request failed|failed to fetch|fetch failed|network error|timed? ?out/i;

/** Herhangi bir hatayı (Supabase auth, PostgREST, ağ, AppError) kullanıcı dostu Türkçe mesaja çevirir. */
export function toUserMessage(error: unknown): string {
  if (error instanceof AppError) return error.message;
  if (typeof error === 'string') return error || FALLBACK;
  if (!error || typeof error !== 'object') return FALLBACK;

  const e = error as ErrorLike;
  const message = e.message ?? '';

  if (NETWORK_PATTERN.test(message)) {
    return 'İnternet bağlantısı kurulamadı. Bağlantınızı kontrol edip tekrar deneyin.';
  }
  if (e.code && AUTH_CODES[e.code]) return AUTH_CODES[e.code]!;
  if (e.code === '42501' || /row-level security|permission denied/i.test(message)) {
    return 'Bu işlem için yetkiniz yok.';
  }
  if (e.code === '23505') return 'Bu kayıt zaten mevcut.';
  if (e.code === '23503')
    return 'Bu kayıt başka kayıtlarla ilişkili olduğu için işlem yapılamıyor.';
  if (e.code === '23514') return 'Girilen değer geçerli aralıkta değil.';
  // Veritabanı fonksiyonlarının (RPC) bilerek fırlattığı Türkçe iş kuralı mesajları (SQLSTATE P0001)
  if (e.code === 'P0001' && message) return message;
  if (e.status === 429) return 'Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar deneyin.';
  if (e.status && e.status >= 500)
    return 'Sunucuya şu anda ulaşılamıyor. Lütfen daha sonra tekrar deneyin.';
  return FALLBACK;
}
