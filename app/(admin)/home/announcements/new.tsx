import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { ChipGroup } from '@/components/ui/Controls';
import { Banner, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { confirm } from '@/components/ui/confirm';
import { useAuthStore } from '@/features/auth/auth.store';
import { publishedAtFrom } from '@/features/announcements/publish';
import { useCreateAnnouncement } from '@/features/announcements/queries';
import { useBuilding } from '@/features/units/queries';
import { parseDateInput, todayIso } from '@/lib/dates';
import { toUserMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { IMPORTANCE_LABELS, type Importance } from '@/types/announcements';

const OPTIONS = (Object.keys(IMPORTANCE_LABELS) as Importance[]).map((value) => ({
  value,
  label: IMPORTANCE_LABELS[value],
}));

export default function NewAnnouncement() {
  const router = useRouter();
  const me = useAuthStore((s) => s.profile?.id);
  const building = useBuilding();
  const create = useCreateAnnouncement();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [importance, setImportance] = useState<Importance>('normal');
  const [date, setDate] = useState(formatDate(todayIso()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  if (building.isLoading) return <LoadingView />;
  if (!building.data || !me) {
    return (
      <Screen edges={['left', 'right']}>
        <Banner tone="info" message="Önce Daireler sekmesinden apartman bilgilerini girin." />
      </Screen>
    );
  }
  const buildingId = building.data.id;

  const publish = (iso: string) => {
    setError(null);
    create
      .mutateAsync({
        buildingId,
        title: title.trim(),
        body: body.trim(),
        importance,
        publishedAt: publishedAtFrom(iso),
        createdBy: me,
      })
      .then(() => router.back())
      .catch((e) => setError(toUserMessage(e)));
  };

  const submit = () => {
    const e: Record<string, string> = {};
    const iso = parseDateInput(date);
    if (title.trim().length < 3) e.title = 'Başlık en az 3 karakter olmalıdır';
    if (!body.trim()) e.body = 'İçerik zorunludur';
    if (!iso) e.date = 'Tarihi GG.AA.YYYY biçiminde girin';
    setErrors(e);
    if (Object.keys(e).length > 0 || !iso) return;
    const future = iso > todayIso();
    confirm({
      title: 'Duyuru yayınlansın mı?',
      message: future
        ? 'İleri tarihli duyuru o gün 09:00’da görünür; sakinlere bildirim gönderilmez.'
        : importance === 'urgent'
          ? 'Acil duyuru tüm sakinlere anında push bildirimi olarak gönderilir.'
          : 'Duyuru tüm sakinlere uygulama içi bildirim olarak gider.',
      confirmText: 'Yayınla',
      onConfirm: () => publish(iso),
    });
  };

  return (
    <Screen edges={['left', 'right']}>
      {error ? <Banner tone="error" message={error} /> : null}
      <TextField
        label="Başlık"
        value={title}
        onChangeText={setTitle}
        error={errors.title}
        placeholder="Örn. Su kesintisi"
      />
      <TextField
        label="İçerik"
        value={body}
        onChangeText={setBody}
        error={errors.body}
        multiline
        numberOfLines={6}
        placeholder="Duyuru metni"
      />
      <ChipGroup
        label="Önem derecesi"
        options={OPTIONS}
        value={importance}
        onChange={setImportance}
      />
      <TextField
        label="Yayın tarihi"
        value={date}
        onChangeText={setDate}
        error={errors.date}
        placeholder="GG.AA.YYYY"
        keyboardType="numbers-and-punctuation"
      />
      <Button title="Yayınla" onPress={submit} loading={create.isPending} />
    </Screen>
  );
}
