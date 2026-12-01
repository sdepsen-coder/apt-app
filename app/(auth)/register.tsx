import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Banner } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { FormTextField } from '@/components/ui/TextField';
import { normalizeTrPhone, registerSchema, type RegisterInput } from '@/features/auth/schemas';
import { toUserMessage } from '@/lib/errors';
import * as authService from '@/services/auth.service';

export default function Register() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const { control, handleSubmit, formState } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', phone: '', password: '', passwordConfirm: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      const { needsEmailConfirmation } = await authService.signUp({
        email: values.email,
        password: values.password,
        fullName: values.fullName,
        phone: values.phone ? normalizeTrPhone(values.phone) : null,
      });
      if (needsEmailConfirmation) setConfirmationSent(true);
      else router.replace('/');
    } catch (e) {
      setError(toUserMessage(e));
    }
  });

  if (confirmationSent) {
    return (
      <Screen>
        <View className="mt-10 gap-4">
          <Text className="text-3xl font-bold text-slate-900">E-postanızı doğrulayın</Text>
          <Banner
            tone="success"
            message="Hesabınız oluşturuldu. E-posta adresinize bir doğrulama bağlantısı gönderdik."
          />
          <Text className="text-base text-slate-600">
            Bağlantıya tıkladıktan sonra giriş yapabilirsiniz. Ardından apartman yöneticisi sizi
            dairenize atayacaktır.
          </Text>
          <Button title="Girişe dön" onPress={() => router.replace('/(auth)/login')} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View className="mb-6 mt-2">
        <Text className="text-3xl font-bold text-slate-900">Kayıt ol</Text>
        <Text className="mt-1 text-base text-slate-600">
          Kayıttan sonra yöneticiniz sizi dairenize atayacaktır.
        </Text>
      </View>

      {error ? <Banner tone="error" message={error} /> : null}

      <FormTextField
        control={control}
        name="fullName"
        label="Ad soyad"
        placeholder="Ayşe Yılmaz"
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
      />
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
        name="phone"
        label="Telefon (opsiyonel)"
        placeholder="0532 123 45 67"
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
      />
      <FormTextField
        control={control}
        name="password"
        label="Şifre"
        placeholder="En az 8 karakter"
        hint="En az 8 karakter, bir harf ve bir rakam"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <FormTextField
        control={control}
        name="passwordConfirm"
        label="Şifre tekrar"
        placeholder="Şifrenizi tekrar girin"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />

      <Button
        title="Kayıt ol"
        onPress={() => void onSubmit()}
        loading={formState.isSubmitting}
        className="mt-2"
      />

      <View className="mt-6 flex-row justify-center gap-1">
        <Text className="text-base text-slate-600">Zaten hesabınız var mı?</Text>
        <Link href="/(auth)/login" className="text-base font-semibold text-brand-700">
          Giriş yapın
        </Link>
      </View>
    </Screen>
  );
}
