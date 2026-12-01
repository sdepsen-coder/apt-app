import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Banner, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { FormTextField } from '@/components/ui/TextField';
import { resetPasswordSchema, type ResetPasswordInput } from '@/features/auth/schemas';
import { toUserMessage } from '@/lib/errors';
import * as authService from '@/services/auth.service';

/** Şifre sıfırlama e-postasındaki bağlantı (apartman://reset-password?code=...) bu ekranı açar. */
export default function ResetPassword() {
  const router = useRouter();
  const url = Linking.useLinkingURL();
  const handledUrl = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const { control, handleSubmit, formState } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', passwordConfirm: '' },
  });

  useEffect(() => {
    if (!url || handledUrl.current === url) return;
    handledUrl.current = url;
    authService
      .startPasswordRecoveryFromUrl(url)
      .then(() => setReady(true))
      .catch((e) => setError(toUserMessage(e)));
  }, [url]);

  const onSubmit = handleSubmit(async ({ password }) => {
    setError(null);
    try {
      await authService.updatePassword(password);
      setDone(true);
    } catch (e) {
      setError(toUserMessage(e));
    }
  });

  if (done) {
    return (
      <Screen>
        <View className="mt-10 gap-4">
          <Text className="text-3xl font-bold text-slate-900">Şifreniz güncellendi</Text>
          <Banner tone="success" message="Yeni şifrenizle giriş yapmaya devam edebilirsiniz." />
          <Button title="Devam et" onPress={() => router.replace('/')} />
        </View>
      </Screen>
    );
  }

  if (!ready && !error) return <LoadingView message="Bağlantı doğrulanıyor…" />;

  return (
    <Screen>
      <View className="mb-6 mt-6">
        <Text className="text-3xl font-bold text-slate-900">Yeni şifre belirleyin</Text>
      </View>
      {error ? <Banner tone="error" message={error} /> : null}
      {ready ? (
        <>
          <FormTextField
            control={control}
            name="password"
            label="Yeni şifre"
            hint="En az 8 karakter, bir harf ve bir rakam"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
          />
          <FormTextField
            control={control}
            name="passwordConfirm"
            label="Yeni şifre tekrar"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
          />
          <Button
            title="Şifreyi güncelle"
            onPress={() => void onSubmit()}
            loading={formState.isSubmitting}
          />
        </>
      ) : (
        <Button title="Girişe dön" variant="secondary" onPress={() => router.replace('/')} />
      )}
    </Screen>
  );
}
