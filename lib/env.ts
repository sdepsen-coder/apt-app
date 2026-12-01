// Expo yalnızca `process.env.EXPO_PUBLIC_*` ifadelerini derleme zamanında gömer;
// bu yüzden değişkenler dinamik değil, doğrudan okunmalıdır.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const env = { supabaseUrl, supabaseAnonKey } as const;

/** `.env` doldurulmadıysa (veya örnek değerler duruyorsa) uygulama yapılandırma ekranı gösterir. */
export const isSupabaseConfigured =
  /^https?:\/\//.test(supabaseUrl) &&
  !supabaseUrl.includes('xxxxxxxx') &&
  supabaseAnonKey.length > 20;
