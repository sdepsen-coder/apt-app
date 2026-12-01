import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { Banner, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { FormTextField } from '@/components/ui/TextField';
import { useAuthStore } from '@/features/auth/auth.store';
import { normalizeTrPhone, profileSchema, type ProfileInput } from '@/features/auth/schemas';
import { ROLE_LABELS } from '@/constants/roles';
import { toUserMessage } from '@/lib/errors';
import * as profileService from '@/services/profile.service';

export function ProfileScreen() {
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  const { control, handleSubmit } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    values: { fullName: profile?.fullName ?? '', phone: profile?.phone ?? '' },
  });

  const save = useMutation({
    mutationFn: (v: ProfileInput) =>
      profileService.updateMyProfile(profile!.id, {
        fullName: v.fullName,
        phone: v.phone ? normalizeTrPhone(v.phone) : null,
      }),
    onSuccess: (updated) => {
      setProfile(updated);
      setMessage({ tone: 'success', text: 'Profiliniz güncellendi.' });
    },
    onError: (e) => setMessage({ tone: 'error', text: toUserMessage(e) }),
  });

  const confirmSignOut = () =>
    Alert.alert('Çıkış yap', 'Hesabınızdan çıkış yapmak istiyor musunuz?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Çıkış yap',
        style: 'destructive',
        onPress: () =>
          void useAuthStore
            .getState()
            .signOut()
            .catch((e) => Alert.alert('Hata', toUserMessage(e))),
      },
    ]);

  if (!profile) return <LoadingView />;

  return (
    <Screen>
      <Text className="mb-4 text-2xl font-bold text-slate-900">Profil</Text>

      <Card className="mb-5">
        <CardTitle>Hesap</CardTitle>
        <Text className="text-base text-slate-900">{profile.email}</Text>
        <View className="mt-2 self-start rounded-full bg-brand-100 px-3 py-1">
          <Text className="text-sm font-semibold text-brand-800">{ROLE_LABELS[profile.role]}</Text>
        </View>
      </Card>

      {message ? <Banner tone={message.tone} message={message.text} /> : null}

      <FormTextField control={control} name="fullName" label="Ad soyad" autoCapitalize="words" />
      <FormTextField
        control={control}
        name="phone"
        label="Telefon"
        placeholder="0532 123 45 67"
        keyboardType="phone-pad"
      />
      <Button
        title="Kaydet"
        onPress={() => {
          setMessage(null);
          void handleSubmit((v) => save.mutateAsync(v).catch(() => undefined))();
        }}
        loading={save.isPending}
      />
      <Button title="Çıkış yap" variant="secondary" onPress={confirmSignOut} className="mt-3" />
    </Screen>
  );
}
