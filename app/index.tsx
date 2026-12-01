import { Redirect } from 'expo-router';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { LoadingView } from '@/components/ui/Feedback';
import { useAuthStore } from '@/features/auth/auth.store';
import { ROLE_HOME } from '@/constants/roles';
import { isSupabaseConfigured } from '@/lib/env';

export default function Index() {
  const status = useAuthStore((s) => s.status);
  const profile = useAuthStore((s) => s.profile);
  const errorMessage = useAuthStore((s) => s.errorMessage);
  const onboardingSeen = useAuthStore((s) => s.onboardingSeen);

  if (!isSupabaseConfigured) {
    return (
      <View className="flex-1 justify-center bg-slate-50 p-6">
        <Text className="mb-2 text-2xl font-bold text-slate-900">Yapılandırma eksik</Text>
        <Text className="text-base text-slate-600">
          .env dosyasında EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_ANON_KEY tanımlı değil.
          .env.example dosyasını .env olarak kopyalayıp Supabase proje bilgilerinizi girin, ardından
          uygulamayı yeniden başlatın.
        </Text>
      </View>
    );
  }

  switch (status) {
    case 'loading':
      return <LoadingView />;
    case 'signedOut':
      return <Redirect href={onboardingSeen ? '/(auth)/login' : '/(auth)/onboarding'} />;
    case 'signedIn':
      return profile ? <Redirect href={ROLE_HOME[profile.role]} /> : <LoadingView />;
    case 'inactive':
      return (
        <BlockedView
          title="Hesabınız pasif"
          message="Hesabınız yönetici tarafından pasife alınmış. Lütfen apartman yönetimiyle iletişime geçin."
        />
      );
    case 'profileError':
      return (
        <BlockedView
          title="Profil yüklenemedi"
          message={errorMessage ?? 'Bir sorun oluştu.'}
          onRetry={() => void useAuthStore.getState().loadProfile()}
        />
      );
  }
}

function BlockedView({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <View className="flex-1 justify-center gap-3 bg-slate-50 p-6">
      <Text className="text-2xl font-bold text-slate-900">{title}</Text>
      <Text className="mb-4 text-base text-slate-600">{message}</Text>
      {onRetry ? <Button title="Tekrar dene" onPress={onRetry} /> : null}
      <Button
        title="Çıkış yap"
        variant="secondary"
        onPress={() => void useAuthStore.getState().signOut()}
      />
    </View>
  );
}
