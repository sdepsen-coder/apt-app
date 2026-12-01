import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { ChipGroup } from '@/components/ui/Controls';
import { Banner, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { useCreateIncome } from '@/features/finance/queries';
import { useBuilding } from '@/features/units/queries';
import { parseDateInput, todayIso } from '@/lib/dates';
import { toUserMessage } from '@/lib/errors';
import { formatDate, parseMoneyInput } from '@/lib/format';
import { INCOME_CATEGORY_LABELS, type IncomeCategory } from '@/types/finance';

// Aidat tahsilatı, ödeme onayında otomatik oluşur; elle yalnızca diğer gelirler eklenir.
const OPTIONS = (['penalty', 'rent', 'other'] as IncomeCategory[]).map((value) => ({
  value,
  label: INCOME_CATEGORY_LABELS[value],
}));

export default function NewIncome() {
  const router = useRouter();
  const building = useBuilding();
  const create = useCreateIncome();
  const [category, setCategory] = useState<IncomeCategory>('other');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(formatDate(todayIso()));
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  if (building.isLoading) return <LoadingView />;
  if (!building.data) {
    return (
      <Screen edges={['left', 'right']}>
        <Banner tone="info" message="Önce Daireler sekmesinden apartman bilgilerini girin." />
      </Screen>
    );
  }
  const buildingId = building.data.id;

  const submit = async () => {
    const amt = parseMoneyInput(amount);
    const iso = parseDateInput(date);
    const e: Record<string, string> = {};
    if (amt === null || amt <= 0) e.amount = 'Geçerli bir tutar girin (örn. 500,00)';
    if (!iso) e.date = 'Tarihi GG.AA.YYYY biçiminde girin';
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setError(null);
    try {
      await create.mutateAsync({
        buildingId,
        category,
        amount: amt!,
        incomeDate: iso!,
        description: description.trim() || null,
      });
      router.back();
    } catch (err) {
      setError(toUserMessage(err));
    }
  };

  return (
    <Screen edges={['left', 'right']}>
      {error ? <Banner tone="error" message={error} /> : null}
      <Banner
        tone="info"
        message="Aidat tahsilatları, ödeme onaylandığında otomatik gelir olarak kaydedilir."
      />
      <ChipGroup label="Kategori" options={OPTIONS} value={category} onChange={setCategory} />
      <TextField
        label="Tutar (₺)"
        value={amount}
        onChangeText={setAmount}
        error={errors.amount}
        keyboardType="decimal-pad"
        placeholder="500,00"
      />
      <TextField
        label="Tarih"
        value={date}
        onChangeText={setDate}
        error={errors.date}
        placeholder="GG.AA.YYYY"
        keyboardType="numbers-and-punctuation"
      />
      <TextField
        label="Açıklama (opsiyonel)"
        value={description}
        onChangeText={setDescription}
        multiline
      />
      <Button title="Geliri kaydet" onPress={() => void submit()} loading={create.isPending} />
    </Screen>
  );
}
