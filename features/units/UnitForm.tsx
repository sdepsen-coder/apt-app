import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/Button';
import { FormSwitch } from '@/components/ui/Controls';
import { Banner } from '@/components/ui/Feedback';
import { FormTextField } from '@/components/ui/TextField';
import { toUserMessage } from '@/lib/errors';
import { emptyUnitForm, unitSchema, type UnitFormValues } from './schemas';

export function UnitForm({
  initial = emptyUnitForm,
  submitLabel,
  onSubmit,
}: {
  initial?: UnitFormValues;
  submitLabel: string;
  onSubmit: (values: UnitFormValues) => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<UnitFormValues>({
    resolver: zodResolver(unitSchema),
    values: initial,
  });

  const submit = handleSubmit(async (values) => {
    setError(null);
    try {
      await onSubmit(values);
    } catch (e) {
      setError(toUserMessage(e));
    }
  });

  return (
    <>
      {error ? <Banner tone="error" message={error} /> : null}
      <FormTextField
        control={control}
        name="block"
        label="Blok (opsiyonel)"
        placeholder="A"
        autoCapitalize="characters"
      />
      <FormTextField
        control={control}
        name="doorNo"
        label="Kapı numarası"
        placeholder="12"
        autoCapitalize="characters"
      />
      <FormTextField
        control={control}
        name="floor"
        label="Kat (opsiyonel)"
        placeholder="3"
        keyboardType="numbers-and-punctuation"
      />
      <FormTextField
        control={control}
        name="unitType"
        label="Daire tipi (opsiyonel)"
        placeholder="2+1"
        autoCapitalize="none"
      />
      <FormTextField
        control={control}
        name="areaM2"
        label="Brüt alan m² (opsiyonel)"
        placeholder="95,5"
        keyboardType="decimal-pad"
        hint="İleride m² bazlı gider dağıtımında kullanılır."
      />
      <FormTextField
        control={control}
        name="monthlyDuesAmount"
        label="Bu daireye özel aylık aidat (opsiyonel)"
        placeholder="1.250,00"
        keyboardType="decimal-pad"
        hint="Boş bırakırsanız apartmanın varsayılan aidatı uygulanır."
      />
      <FormSwitch
        control={control}
        name="isActive"
        label="Aktif daire"
        description="Pasif daireler yeni aidat tahakkukuna dahil edilmez."
      />
      <Button title={submitLabel} onPress={() => void submit()} loading={formState.isSubmitting} />
    </>
  );
}
