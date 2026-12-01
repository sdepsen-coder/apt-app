import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Banner } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { FormTextField } from '@/components/ui/TextField';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@/features/auth/schemas';
import { toUserMessage } from '@/lib/errors';
import * as authService from '@/services/auth.service';

export default function ForgotPassword() {
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const { control, handleSubmit, formState } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    setError(null);
    try {
      await authService.requestPasswordReset(email);
      setSent(true);
    } catch (e) {
      setError(toUserMessage(e));
    }
  });

  return (
    <Screen>
      <View className="mb-6 mt-6">
        <Text className="text-3xl font-bold text-slate-900">Şifremi unuttum</Text>
        <Text className="mt-1 text-base text-slate-600">
          E-posta adresinizi girin, size şifre sıfırlama bağlantısı gönderelim.
        </Text>
      </View>

      {error ? <Banner tone="error" message={error} /> : null}
      {sent ? (
        <Banner
          tone="success"
          message="Bu e-posta ile kayıtlı bir hesap varsa şifre sıfırlama bağlantısı gönderildi."
        />
      ) : null}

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

      <Button
        title="Bağlantı gönder"
        onPress={() => void onSubmit()}
        loading={formState.isSubmitting}
      />

      <Link
        href="/(auth)/login"
        className="mt-6 self-center py-2 text-base font-semibold text-brand-700"
      >
        Girişe dön
      </Link>
    </Screen>
  );
}
