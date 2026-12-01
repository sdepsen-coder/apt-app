import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/Button';
import { ChipGroup, FormChips } from '@/components/ui/Controls';
import { Banner, LoadingView } from '@/components/ui/Feedback';
import { FilePicker } from '@/components/ui/FilePicker';
import { Screen } from '@/components/ui/Screen';
import { FormTextField } from '@/components/ui/TextField';
import { useAuthStore } from '@/features/auth/auth.store';
import { useCreateRequest } from '@/features/maintenance/queries';
import { useBuilding, useUnits } from '@/features/units/queries';
import { toUserMessage } from '@/lib/errors';
import type { PickedFile } from '@/lib/files';
import { unitLabel } from '@/types/units';
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  type MaintenanceCategory,
  type MaintenancePriority,
} from '@/types/maintenance';

const schema = z.object({
  title: z.string().trim().min(3, 'Başlık en az 3 karakter olmalıdır').max(120, 'Başlık çok uzun'),
  description: z.string().trim().max(2000, 'Açıklama en fazla 2000 karakter olabilir'),
  category: z.string(),
  priority: z.string(),
});
type Values = z.infer<typeof schema>;

const CATEGORY_OPTIONS = (Object.keys(CATEGORY_LABELS) as MaintenanceCategory[]).map((value) => ({
  value,
  label: CATEGORY_LABELS[value],
}));
const PRIORITY_OPTIONS = (Object.keys(PRIORITY_LABELS) as MaintenancePriority[]).map((value) => ({
  value,
  label: PRIORITY_LABELS[value],
}));

export default function NewRequest() {
  const router = useRouter();
  const me = useAuthStore((s) => s.profile?.id);
  const building = useBuilding();
  const units = useUnits();
  const create = useCreateRequest();
  const [unitId, setUnitId] = useState<string>('');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { control, handleSubmit } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', description: '', category: 'other', priority: 'normal' },
  });

  if (building.isLoading || units.isLoading) return <LoadingView />;
  if (!building.data || !me) {
    return (
      <Screen edges={['left', 'right']}>
        <Banner
          tone="info"
          message="Arıza bildirebilmek için yöneticinin sizi bir daireye atamış olması gerekir."
        />
      </Screen>
    );
  }
  const buildingId = building.data.id;
  const myUnits = units.data ?? [];
  const selectedUnit = unitId || (myUnits.length === 1 ? (myUnits[0]?.id ?? '') : '');

  const submit = handleSubmit(async (v) => {
    setError(null);
    try {
      const id = await create.mutateAsync({
        buildingId,
        unitId: selectedUnit || null,
        createdBy: me,
        title: v.title,
        description: v.description,
        category: v.category as MaintenanceCategory,
        priority: v.priority as MaintenancePriority,
        file,
        onProgress: setProgress,
      });
      router.replace(`/(resident)/maintenance/${id}`);
    } catch (e) {
      setProgress(null);
      setError(toUserMessage(e));
    }
  });

  return (
    <Screen edges={['left', 'right']}>
      {error ? <Banner tone="error" message={error} /> : null}
      <FormTextField
        control={control}
        name="title"
        label="Başlık"
        placeholder="Örn. Asansör çalışmıyor"
        editable={!create.isPending}
      />
      <FormTextField
        control={control}
        name="description"
        label="Açıklama"
        placeholder="Sorunu kısaca anlatın"
        multiline
        editable={!create.isPending}
      />
      <FormChips control={control} name="category" label="Kategori" options={CATEGORY_OPTIONS} />
      <FormChips control={control} name="priority" label="Öncelik" options={PRIORITY_OPTIONS} />
      {myUnits.length > 1 ? (
        <ChipGroup
          label="Hangi daire?"
          options={[
            ...myUnits.map((u) => ({ value: u.id, label: unitLabel(u) })),
            { value: '', label: 'Ortak alan' },
          ]}
          value={selectedUnit}
          onChange={setUnitId}
        />
      ) : null}
      <FilePicker
        label="Fotoğraf (opsiyonel)"
        value={file}
        onChange={setFile}
        progress={create.isPending && file ? (progress ?? 0) : null}
        disabled={create.isPending}
      />
      <Button title="Talebi gönder" onPress={() => void submit()} loading={create.isPending} />
    </Screen>
  );
}
