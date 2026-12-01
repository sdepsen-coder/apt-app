import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Text } from 'react-native';

import { Button } from '@/components/ui/Button';
import { FormChips, FormSwitch } from '@/components/ui/Controls';
import { Banner, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { FormTextField } from '@/components/ui/TextField';
import {
  buildingSchema,
  toBuildingPayload,
  type BuildingFormValues,
} from '@/features/units/schemas';
import { useBuilding, useProfiles, useSaveBuilding } from '@/features/units/queries';
import { useAuthStore } from '@/features/auth/auth.store';
import { toUserMessage } from '@/lib/errors';
import { formatIban } from '@/lib/iban';

export default function BuildingScreen() {
  const router = useRouter();
  const building = useBuilding();
  const profiles = useProfiles();
  const save = useSaveBuilding();
  const myProfileId = useAuthStore((s) => s.profile?.id ?? '');
  const [error, setError] = useState<string | null>(null);

  const b = building.data;
  const values: BuildingFormValues = {
    name: b?.name ?? '',
    address: b?.address ?? '',
    iban: b?.iban ? formatIban(b.iban) : '',
    defaultMonthlyDues: b ? String(b.defaultMonthlyDues).replace('.', ',') : '',
    lateFeeEnabled: b?.lateFeeEnabled ?? false,
    lateFeeRate: b && b.lateFeeRate > 0 ? String(b.lateFeeRate).replace('.', ',') : '',
    managerProfileId: b?.managerProfileId ?? myProfileId,
  };
  const { control, handleSubmit, formState } = useForm<BuildingFormValues>({
    resolver: zodResolver(buildingSchema),
    values,
  });
  const lateFeeEnabled = useWatch({ control, name: 'lateFeeEnabled' });

  if (building.isLoading) return <LoadingView />;
  if (building.isError) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState
          message={toUserMessage(building.error)}
          onRetry={() => void building.refetch()}
        />
      </Screen>
    );
  }

  const admins = (profiles.data ?? [])
    .filter((p) => p.role === 'admin' && p.isActive)
    .map((p) => ({ value: p.id, label: p.fullName || p.email || 'Yönetici' }));

  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    try {
      await save.mutateAsync({ id: b?.id ?? null, payload: toBuildingPayload(v) });
      router.back();
    } catch (e) {
      setError(toUserMessage(e));
    }
  });

  return (
    <Screen edges={['left', 'right']}>
      {!b ? (
        <Banner tone="info" message="Henüz apartman bilgisi yok. Bilgileri girip kaydedin." />
      ) : null}
      {error ? <Banner tone="error" message={error} /> : null}

      <FormTextField
        control={control}
        name="name"
        label="Apartman adı"
        placeholder="Güneş Apartmanı"
        autoCapitalize="words"
      />
      <FormTextField
        control={control}
        name="address"
        label="Adres (opsiyonel)"
        multiline
        numberOfLines={3}
        autoCapitalize="sentences"
      />
      <FormTextField
        control={control}
        name="iban"
        label="IBAN"
        placeholder="TR00 0000 0000 0000 0000 0000 00"
        autoCapitalize="characters"
        autoCorrect={false}
        hint="Sakinlerin aidat havalesi yapacağı hesap."
      />
      <FormTextField
        control={control}
        name="defaultMonthlyDues"
        label="Varsayılan aylık aidat (₺)"
        placeholder="1.250,00"
        keyboardType="decimal-pad"
        hint="Daireye özel tutar girilmemişse bu tutar uygulanır."
      />

      <FormSwitch
        control={control}
        name="lateFeeEnabled"
        label="Gecikme faizi uygula"
        description="Gecikilen her başlamış ay için borç tutarının yüzdesi eklenir."
      />
      {lateFeeEnabled ? (
        <FormTextField
          control={control}
          name="lateFeeRate"
          label="Aylık gecikme faizi oranı (%)"
          placeholder="2,5"
          keyboardType="decimal-pad"
        />
      ) : null}

      {admins.length > 1 ? (
        <FormChips
          control={control}
          name="managerProfileId"
          label="Apartman yöneticisi"
          options={admins}
        />
      ) : null}
      {admins.length <= 1 ? (
        <Text className="mb-4 text-sm text-slate-500">Yönetici: sizin hesabınız.</Text>
      ) : null}

      <Button title="Kaydet" onPress={() => void onSubmit()} loading={formState.isSubmitting} />
    </Screen>
  );
}
