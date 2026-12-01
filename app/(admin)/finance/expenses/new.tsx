import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { ChipGroup } from '@/components/ui/Controls';
import { Banner, LoadingView } from '@/components/ui/Feedback';
import { FilePicker } from '@/components/ui/FilePicker';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { useCreateExpense } from '@/features/finance/queries';
import { useBuilding } from '@/features/units/queries';
import { parseDateInput, todayIso } from '@/lib/dates';
import { toUserMessage } from '@/lib/errors';
import type { PickedFile } from '@/lib/files';
import { formatDate, parseMoneyInput } from '@/lib/format';
import { EXPENSE_CATEGORY_LABELS, type ExpenseCategory } from '@/types/finance';

const OPTIONS = (Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((value) => ({
  value,
  label: EXPENSE_CATEGORY_LABELS[value],
}));

export default function NewExpense() {
  const router = useRouter();
  const building = useBuilding();
  const create = useCreateExpense();
  const [category, setCategory] = useState<ExpenseCategory>('electricity');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(formatDate(todayIso()));
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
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
    if (amt === null || amt <= 0) e.amount = 'Geçerli bir tutar girin (örn. 1.250,00)';
    if (!iso) e.date = 'Tarihi GG.AA.YYYY biçiminde girin';
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setError(null);
    try {
      const id = await create.mutateAsync({
        buildingId,
        category,
        amount: amt!,
        expenseDate: iso!,
        description: description.trim() || null,
        file,
        onProgress: setProgress,
      });
      router.replace(`/(admin)/finance/expenses/${id}`);
    } catch (err) {
      setProgress(null);
      setError(toUserMessage(err));
    }
  };

  return (
    <Screen edges={['left', 'right']}>
      {error ? <Banner tone="error" message={error} /> : null}
      <ChipGroup label="Kategori" options={OPTIONS} value={category} onChange={setCategory} />
      <TextField
        label="Tutar (₺)"
        value={amount}
        onChangeText={setAmount}
        error={errors.amount}
        keyboardType="decimal-pad"
        placeholder="1.250,00"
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
      <FilePicker
        label="Fatura / fiş (opsiyonel)"
        allowPdf
        value={file}
        onChange={setFile}
        progress={create.isPending && file ? (progress ?? 0) : null}
        disabled={create.isPending}
      />
      <Button title="Gideri kaydet" onPress={() => void submit()} loading={create.isPending} />
    </Screen>
  );
}
