import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { ChipGroup, SearchInput } from '@/components/ui/Controls';
import { Banner, EmptyState, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { useAddResident, useProfiles, useSetOwner, useUnit } from '@/features/units/queries';
import { matchesProfile } from '@/features/units/selectors';
import { toUserMessage } from '@/lib/errors';
import { RELATIONSHIP_LABELS, unitLabel, type Relationship } from '@/types/units';

const RELATIONSHIP_OPTIONS = (Object.keys(RELATIONSHIP_LABELS) as Relationship[]).map((value) => ({
  value,
  label: RELATIONSHIP_LABELS[value],
}));

/** Kayıtlı kullanıcılar arasından malik veya sakin atama (?mode=owner | resident). */
export default function AssignToUnit() {
  const { id, mode } = useLocalSearchParams<{ id: string; mode?: string }>();
  const isOwner = mode === 'owner';
  const router = useRouter();
  const unit = useUnit(id);
  const profiles = useProfiles();
  const addResident = useAddResident();
  const setOwner = useSetOwner();

  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [relationship, setRelationship] = useState<Relationship>('tenant');
  const [error, setError] = useState<string | null>(null);

  const candidates = useMemo(() => {
    if (!profiles.data || !unit.data) return [];
    const taken = new Set(unit.data.residents.map((r) => r.profileId));
    return profiles.data.filter(
      (p) =>
        p.isActive &&
        p.role !== 'vendor' &&
        (isOwner ? p.id !== unit.data!.ownerProfileId : !taken.has(p.id)) &&
        matchesProfile(p, query),
    );
  }, [profiles.data, unit.data, isOwner, query]);

  if (unit.isLoading || profiles.isLoading) return <LoadingView />;
  if (unit.isError || profiles.isError || !unit.data) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState
          message={toUserMessage(unit.error ?? profiles.error)}
          onRetry={() => {
            void unit.refetch();
            void profiles.refetch();
          }}
        />
      </Screen>
    );
  }

  const submit = async () => {
    if (!selected) return;
    setError(null);
    try {
      if (isOwner) await setOwner.mutateAsync({ unitId: id, profileId: selected });
      else await addResident.mutateAsync({ unitId: id, profileId: selected, relationship });
      router.back();
    } catch (e) {
      setError(toUserMessage(e));
    }
  };

  return (
    <Screen edges={['left', 'right']}>
      <Text className="mb-1 text-xl font-bold text-slate-900">
        {isOwner ? 'Malik ata' : 'Sakin ekle'} · {unitLabel(unit.data)}
      </Text>
      <Text className="mb-4 text-base text-slate-500">
        Kayıtlı kullanıcılar arasından seçin. Kişi henüz kayıt olmadıysa uygulamaya kayıt olmasını
        isteyin.
      </Text>

      {error ? <Banner tone="error" message={error} /> : null}
      <SearchInput
        value={query}
        onChangeText={setQuery}
        placeholder="Ad, e-posta veya telefon ara"
      />

      {candidates.length === 0 ? (
        <EmptyState
          title="Atanabilecek kullanıcı yok"
          message={
            query
              ? 'Aramanızı değiştirin.'
              : 'Tüm aktif kullanıcılar bu daireye zaten atanmış olabilir.'
          }
        />
      ) : (
        candidates.map((p) => {
          const isSelected = p.id === selected;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              onPress={() => setSelected(p.id)}
              className={`mb-2 min-h-[60px] justify-center rounded-2xl border px-4 py-3 ${
                isSelected ? 'border-brand-700 bg-brand-50' : 'border-slate-200 bg-white'
              }`}
            >
              <Text className="text-base font-semibold text-slate-900">
                {p.fullName || '(adsız)'}
              </Text>
              <Text className="text-sm text-slate-500">
                {[p.email, p.phone].filter(Boolean).join(' · ')}
              </Text>
            </Pressable>
          );
        })
      )}

      {!isOwner && selected ? (
        <View className="mt-3">
          <ChipGroup
            label="İlişki"
            options={RELATIONSHIP_OPTIONS}
            value={relationship}
            onChange={setRelationship}
          />
        </View>
      ) : null}

      <Button
        title={isOwner ? 'Malik olarak ata' : 'Sakin olarak ekle'}
        onPress={() => void submit()}
        disabled={!selected}
        loading={addResident.isPending || setOwner.isPending}
        className="mt-2"
      />
    </Screen>
  );
}
