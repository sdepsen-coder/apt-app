import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Banner, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { useAddExtraCharge } from '@/features/dues/queries';
import { useUnits } from '@/features/units/queries';
import { UnitPicker } from '@/features/units/UnitPicker';
import { parseDateInput, todayIso } from '@/lib/dates';
import { toUserMessage } from '@/lib/errors';
import { formatDate, parseMoneyInput } from '@/lib/format';

/** Daire bazlı ek borç: su, otopark, özel gider… */
export default function ExtraCharge() {
  const router = useRouter();
  const units = useUnits();
  const add = useAddExtraCharge();
  const [unitId, setUnitId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [due, setDue] = useState(formatDate(todayIso()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  if (units.isLoading) return <LoadingView />;

  const submit = async () => {
    const e: Record<string, string> = {};
    const amt = parseMoneyInput(amount);
    const dueIso = parseDateInput(due);
    if (!unitId) e.unit = 'Daire seçin';
    if (amt === null || amt <= 0) e.amount = 'Geçerli bir tutar girin (örn. 250,00)';
    if (!description.trim()) e.description = 'Açıklama zorunludur';
    if (!dueIso) e.due = 'Tarihi GG.AA.YYYY biçiminde girin';
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setError(null);
    try {
      await add.mutateAsync({
        unitId: unitId!,
        amount: amt!,
        description: description.trim(),
        dueDate: dueIso!,
      });
      router.back();
    } catch (err) {
      setError(toUserMessage(err));
    }
  };

  return (
    <Screen edges={['left', 'right']}>
      {error ? <Banner tone="error" message={error} /> : null}
      <UnitPicker
        units={(units.data ?? []).filter((u) => u.isActive)}
        value={unitId}
        onChange={setUnitId}
        error={errors.unit}
      />
      <TextField
        label="Tutar (₺)"
        value={amount}
        onChangeText={setAmount}
        error={errors.amount}
        keyboardType="decimal-pad"
        placeholder="250,00"
      />
      <TextField
        label="Açıklama"
        value={description}
        onChangeText={setDescription}
        error={errors.description}
        placeholder="Örn. Ocak su faturası payı"
      />
      <TextField
        label="Son ödeme tarihi"
        value={due}
        onChangeText={setDue}
        error={errors.due}
        placeholder="GG.AA.YYYY"
        keyboardType="numbers-and-punctuation"
      />
      <Button title="Borcu ekle" onPress={() => void submit()} loading={add.isPending} />
    </Screen>
  );
}
