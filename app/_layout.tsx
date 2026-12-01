import '../global.css';
import '@/lib/nativewind-setup';

import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/OfflineBanner';
import { useAuthStore } from '@/features/auth/auth.store';
import { usePushSetup } from '@/features/notifications/push';
import { isSupabaseConfigured } from '@/lib/env';
import { queryClient } from '@/lib/query-client';

void SplashScreen.preventAutoHideAsync();

/**
 * Rota güvenliği burada (UX amaçlı) uygulanır; gerçek yetkilendirme Supabase RLS'tedir.
 * `index` ilk ekrandır: oturum durumuna göre doğru yere yönlendirir.
 */
export default function RootLayout() {
  const status = useAuthStore((s) => s.status);
  const role = useAuthStore((s) => s.profile?.role);
  const profileId = useAuthStore((s) => s.profile?.id);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    return useAuthStore.getState().initialize();
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || status !== 'loading') void SplashScreen.hideAsync();
  }, [status]);

  const signedIn = status === 'signedIn';
  usePushSetup(signedIn ? profileId : undefined, signedIn ? role : undefined);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <View className="flex-1">
          <OfflineBanner />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="reset-password" />
            <Stack.Protected guard={status === 'signedOut'}>
              <Stack.Screen name="(auth)" />
            </Stack.Protected>
            <Stack.Protected guard={signedIn && role === 'resident'}>
              <Stack.Screen name="(resident)" />
            </Stack.Protected>
            <Stack.Protected guard={signedIn && role === 'admin'}>
              <Stack.Screen name="(admin)" />
            </Stack.Protected>
            <Stack.Protected guard={signedIn && role === 'vendor'}>
              <Stack.Screen name="(vendor)" />
            </Stack.Protected>
          </Stack>
        </View>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
