import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { env } from './env';

/**
 * Tek Supabase client'ı. UI bileşenleri bunu doğrudan import etmez (bkz. eslint no-restricted-imports);
 * tüm çağrılar `services/` katmanından yapılır.
 *
 * `.env` eksikse createClient hata fırlatmasın diye yer tutucu değer kullanılır;
 * uygulama bu durumda yapılandırma ekranı gösterir (bkz. app/_layout.tsx).
 *
 * TODO: Oturum token'ları AsyncStorage'da düz metin tutuluyor. Production öncesi
 * şifreli saklama (expo-secure-store + AES anahtarı, "LargeSecureStore" deseni) değerlendirilmeli.
 */
export const supabase = createClient(
  env.supabaseUrl || 'http://localhost:54321',
  env.supabaseAnonKey || 'public-anon-key-not-configured',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false, // React Native'de URL'den oturum okunmaz; deep link elle işlenir
      flowType: 'pkce',
    },
  },
);

// Uygulama arka plandayken token yenilemeyi durdur, öne gelince sürdür.
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    void supabase.auth.startAutoRefresh();
  } else {
    void supabase.auth.stopAutoRefresh();
  }
});
