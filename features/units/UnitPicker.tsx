import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { SearchInput } from '@/components/ui/Controls';
import { EmptyState } from '@/components/ui/Feedback';
import { unitLabel, type Unit } from '@/types/units';

/** Daire seçici (arama + tek seçim). */
export function UnitPicker({
  units,
  value,
  onChange,
  label = 'Daire',
  error,
}: {
  units: Unit[];
  value: string | null;
  onChange: (unitId: string) => void;
  label?: string;
  error?: string;
}) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr');
    return units.filter(
      (u) => !q || `${unitLabel(u)} ${u.owner?.fullName ?? ''}`.toLocaleLowerCase('tr').includes(q),
    );
  }, [units, query]);

  return (
    <View className="mb-4">
      <Text className="mb-1.5 text-sm font-medium text-slate-700">{label}</Text>
      <SearchInput value={query} onChangeText={setQuery} placeholder="Daire ara" />
      {filtered.length === 0 ? (
        <EmptyState title="Daire bulunamadı" />
      ) : (
        <View className="flex-row flex-wrap gap-2">
          {filtered.map((u) => {
            const selected = u.id === value;
            return (
              <Pressable
                key={u.id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => onChange(u.id)}
                className={`min-h-[44px] justify-center rounded-full border px-4 ${
                  selected ? 'border-brand-700 bg-brand-700' : 'border-slate-300 bg-white'
                }`}
              >
                <Text
                  className={`text-base font-medium ${selected ? 'text-white' : 'text-slate-700'}`}
                >
                  {unitLabel(u)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {error ? <Text className="mt-1 text-sm text-red-600">{error}</Text> : null}
    </View>
  );
}
