import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Badge, ChipGroup, ListRow, SwitchRow } from '@/components/ui/Controls';
import { Banner, EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { confirm } from '@/components/ui/confirm';
import { ROLE_LABELS, type UserRole } from '@/constants/roles';
import { useAuthStore } from '@/features/auth/auth.store';
import { useProfiles, useUnits, useUpdateProfileAdmin } from '@/features/units/queries';
import { unitsOfProfile } from '@/features/units/selectors';
import { toUserMessage } from '@/lib/errors';
import { RELATIONSHIP_LABELS, unitLabel } from '@/types/units';

const ROLE_OPTIONS = (Object.keys(ROLE_LABELS) as UserRole[]).map((value) => ({
  value,
  label: ROLE_LABELS[value],
}));

export default function UserDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const me = useAuthStore((s) => s.profile?.id);
  const profiles = useProfiles();
  const units = useUnits();
  const update = useUpdateProfileAdmin();
  const [error, setError] = useState<string | null>(null);

  if (profiles.isLoading || units.isLoading) return <LoadingView />;
  const profile = profiles.data?.find((p) => p.id === id);
  if (profiles.isError || !profile) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState
          message={profiles.isError ? toUserMessage(profiles.error) : 'Kullanıcı bulunamadı.'}
          onRetry={() => void profiles.refetch()}
        />
      </Screen>
    );
  }

  const isSelf = profile.id === me;
  const linked = unitsOfProfile(units.data ?? [], profile.id);

  const apply = async (patch: { role?: UserRole; isActive?: boolean }) => {
    setError(null);
    try {
      await update.mutateAsync({ profileId: profile.id, patch });
    } catch (e) {
      setError(toUserMessage(e));
    }
  };

  const changeRole = (role: UserRole) => {
    if (role === profile.role || isSelf) return;
    confirm({
      title: `Rol “${ROLE_LABELS[role]}” olarak değiştirilsin mi?`,
      message:
        role === 'admin'
          ? 'Yönetici, apartmandaki tüm verileri görebilir ve düzenleyebilir.'
          : 'Kullanıcının erişimi yeni role göre değişir; kişi yeniden giriş yapmalıdır.',
      confirmText: 'Değiştir',
      destructive: role === 'admin' || profile.role === 'admin',
      onConfirm: () => void apply({ role }),
    });
  };

  return (
    <Screen edges={['left', 'right']}>
      {error ? <Banner tone="error" message={error} /> : null}

      <Card className="mb-4">
        <Text className="text-xl font-bold text-slate-900">{profile.fullName || '(adsız)'}</Text>
        {profile.email ? (
          <Text className="mt-1 text-base text-slate-600">{profile.email}</Text>
        ) : null}
        {profile.phone ? <Text className="text-base text-slate-600">{profile.phone}</Text> : null}
        <View className="mt-2">
          <Badge tone="brand" label={ROLE_LABELS[profile.role]} />
        </View>
      </Card>

      <ChipGroup label="Rol" options={ROLE_OPTIONS} value={profile.role} onChange={changeRole} />
      {isSelf ? (
        <Text className="-mt-2 mb-4 text-sm text-slate-500">
          Kendi rolünüzü ve aktiflik durumunuzu değiştirmek, hesabınızı kilitleyebileceği için
          kapalıdır.
        </Text>
      ) : null}

      <SwitchRow
        label="Hesap aktif"
        description="Pasif kullanıcı uygulamada hiçbir veriye erişemez."
        value={profile.isActive}
        onValueChange={(v) =>
          isSelf
            ? undefined
            : v
              ? void apply({ isActive: true })
              : confirm({
                  title: 'Hesap pasife alınsın mı?',
                  message: 'Kullanıcı giriş yapsa bile hiçbir veriye erişemez.',
                  confirmText: 'Pasife al',
                  destructive: true,
                  onConfirm: () => void apply({ isActive: false }),
                })
        }
      />

      <Text className="mb-2 mt-2 text-lg font-bold text-slate-900">Daireleri</Text>
      {linked.length === 0 ? (
        <EmptyState
          title="Henüz bir daireye bağlı değil"
          message="Daire detayından “Sakin ekle” veya “Malik ata” ile bu kullanıcıyı bir daireye bağlayın."
        />
      ) : (
        linked.map(({ unit, isOwner, resident }) => (
          <ListRow
            key={unit.id}
            title={unitLabel(unit)}
            subtitle={[
              isOwner ? 'Malik' : null,
              resident ? RELATIONSHIP_LABELS[resident.relationship] : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            onPress={() => router.push(`/(admin)/units/${unit.id}`)}
            right={resident && !resident.isActive ? <Badge label="Pasif" /> : undefined}
          />
        ))
      )}
    </Screen>
  );
}
