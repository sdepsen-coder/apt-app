import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Banner } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { FormTextField } from '@/components/ui/TextField';
import { loginSchema, type LoginInput } from '@/features/auth/schemas';
import { toUserMessage } from '@/lib/errors';
import * as authService from '@/services/auth.service';

export default function Login() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setError(null);
    try {
      await authService.signIn(email, password);
      router.replace('/'); // rol bazlı yönlendirmeyi index yapar
    } catch (e) {
      setError(toUserMessage(e));
    }
  });

  return (
    <Screen>
      <View className="mb-8 mt-6">
        <Text className="text-3xl font-bold text-slate-900">Hoş geldiniz</Text>
        <Text className="mt-1 text-base text-slate-600">Hesabınıza giriş yapın.</Text>
      </View>

      {error ? <Banner tone="error" message={error} /> : null}

      <FormTextField
        control={control}
        name="email"
        label="E-posta"
        placeholder="ornek@eposta.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <FormTextField
        control={control}
        name="password"
        label="Şifre"
        placeholder="Şifreniz"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
      />

      <Link
        href="/(auth)/forgot-password"
        className="mb-6 self-end py-2 text-base font-medium text-brand-700"
      >
        Şifremi unuttum
      </Link>

      <Button title="Giriş yap" onPress={() => void onSubmit()} loading={formState.isSubmitting} />

      <View className="mt-6 flex-row justify-center gap-1">
        <Text className="text-base text-slate-600">Hesabınız yok mu?</Text>
        <Link href="/(auth)/register" className="text-base font-semibold text-brand-700">
          Kayıt olun
        </Link>
      </View>
    </Screen>
  );
}
