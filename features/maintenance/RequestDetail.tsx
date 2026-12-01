import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { ChipGroup } from '@/components/ui/Controls';
import { Banner, ErrorState, LoadingView } from '@/components/ui/Feedback';
import { FilePicker } from '@/components/ui/FilePicker';
import { RemoteFile } from '@/components/ui/RemoteFile';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { confirm } from '@/components/ui/confirm';
import type { UserRole } from '@/constants/roles';
import { useAuthStore } from '@/features/auth/auth.store';
import { useProfiles } from '@/features/units/queries';
import { toUserMessage } from '@/lib/errors';
import type { PickedFile } from '@/lib/files';
import { formatDateTime } from '@/lib/format';
import { unitLabel } from '@/types/units';
import { CATEGORY_LABELS, STATUS_LABELS, type MaintenanceStatus } from '@/types/maintenance';
import { PriorityBadge, StatusBadge, Timeline } from './components';
import {
  useAddComment,
  useAssignRequest,
  useRequest,
  useRequestUpdates,
  useUpdateStatus,
} from './queries';
import { ACTION_LABELS, availableStatusActions, canAssign, isFinalStatus } from './rules';

/** Arıza detayı: sakin, yönetici ve teknisyen için rol bazlı eylemlerle ortak ekran. */
export function RequestDetail({ id, role }: { id: string; role: UserRole }) {
  const me = useAuthStore((s) => s.profile?.id);
  const request = useRequest(id);
  const updates = useRequestUpdates(id);
  const profiles = useProfiles(); // yalnızca yöneticide anlamlı; sakin/teknisyende RLS nedeniyle yalnızca kendi kaydı döner
  const assign = useAssignRequest();
  const changeStatus = useUpdateStatus();
  const comment = useAddComment();

  const [vendorId, setVendorId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (request.isLoading) return <LoadingView />;
  if (request.isError || !request.data) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState message={toUserMessage(request.error)} onRetry={() => void request.refetch()} />
      </Screen>
    );
  }
  const r = request.data;
  const actions = availableStatusActions({
    role,
    status: r.status,
    isCreator: r.createdBy === me,
    isAssignee: r.assignedTo === me,
  });
  const vendors = (profiles.data ?? []).filter((p) => p.role === 'vendor' && p.isActive);
  const busy = assign.isPending || changeStatus.isPending || comment.isPending;
  const final = isFinalStatus(r.status);

  const reset = () => {
    setNote('');
    setFile(null);
    setProgress(null);
  };
  const guard = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      reset();
    } catch (e) {
      setProgress(null);
      setError(toUserMessage(e));
    }
  };

  const doStatus = (status: MaintenanceStatus) =>
    confirm({
      title: `${STATUS_LABELS[status]} olarak işaretlensin mi?`,
      message: status === 'cancelled' ? 'İptal edilen talep yeniden açılamaz.' : undefined,
      confirmText: 'Evet',
      destructive: status === 'cancelled',
      onConfirm: () =>
        void guard(() =>
          changeStatus.mutateAsync({
            requestId: r.id,
            status,
            message: note.trim() || null,
            file,
            onProgress: setProgress,
          }),
        ),
    });

  const doComment = () => {
    if (!note.trim() && !file) return setError('Yorum yazın veya fotoğraf ekleyin.');
    void guard(() =>
      comment.mutateAsync({
        requestId: r.id,
        userId: me!,
        message: note.trim() || null,
        file,
        onProgress: setProgress,
      }),
    );
  };

  return (
    <Screen
      edges={['left', 'right']}
      refreshing={request.isRefetching}
      onRefresh={() => {
        void request.refetch();
        void updates.refetch();
      }}
    >
      {error ? <Banner tone="error" message={error} /> : null}

      <Card className="mb-4">
        <View className="mb-2 flex-row items-start justify-between gap-2">
          <Text className="flex-1 text-xl font-bold text-slate-900">{r.title}</Text>
          <StatusBadge status={r.status} />
        </View>
        <View className="mb-2 flex-row gap-2">
          <PriorityBadge priority={r.priority} />
        </View>
        <Text className="text-base text-slate-600">
          {CATEGORY_LABELS[r.category]} · {r.unit ? unitLabel(r.unit) : 'Ortak alan'}
        </Text>
        <Text className="text-sm text-slate-500">
          {r.creatorName ? `${r.creatorName} · ` : ''}
          {formatDateTime(r.createdAt)}
        </Text>
        {r.assigneeName ? (
          <Text className="mt-1 text-base text-slate-700">Teknisyen: {r.assigneeName}</Text>
        ) : null}
        {r.description ? (
          <Text className="mt-3 text-base text-slate-800">{r.description}</Text>
        ) : null}
        {r.photoPath ? (
          <View className="mt-3">
            <RemoteFile bucket="maintenance-photos" path={r.photoPath} label="Fotoğraf" />
          </View>
        ) : null}
      </Card>

      {canAssign(role, r.status) ? (
        <Card className="mb-4">
          <CardTitle>{r.status === 'assigned' ? 'Yeniden ata' : 'Teknisyen ata'}</CardTitle>
          {vendors.length === 0 ? (
            <Text className="text-base text-slate-500">
              Atanabilecek teknisyen yok. Daireler → Kullanıcılar bölümünden bir kullanıcıya
              “Teknisyen” rolü verin.
            </Text>
          ) : (
            <>
              <ChipGroup
                options={vendors.map((v) => ({
                  value: v.id,
                  label: v.fullName || v.email || 'Teknisyen',
                }))}
                value={vendorId ?? ''}
                onChange={setVendorId}
              />
              <Button
                title="Ata"
                disabled={!vendorId}
                loading={assign.isPending}
                onPress={() =>
                  void guard(() => assign.mutateAsync({ requestId: r.id, vendorId: vendorId! }))
                }
              />
            </>
          )}
        </Card>
      ) : null}

      {!final || actions.length > 0 ? (
        <Card className="mb-4">
          <CardTitle>{actions.length > 0 ? 'Güncelle / yorum ekle' : 'Yorum ekle'}</CardTitle>
          <TextField
            label="Not"
            value={note}
            onChangeText={setNote}
            multiline
            placeholder="Açıklama yazın…"
            editable={!busy}
          />
          <FilePicker
            label="Fotoğraf (opsiyonel)"
            value={file}
            onChange={setFile}
            progress={busy && file ? (progress ?? 0) : null}
            disabled={busy}
          />
          <View className="gap-2">
            {actions.map((s) => (
              <Button
                key={s}
                title={ACTION_LABELS[s]}
                variant={s === 'cancelled' ? 'danger' : 'primary'}
                onPress={() => doStatus(s)}
                disabled={busy}
              />
            ))}
            <Button
              title="Yorum gönder"
              variant="secondary"
              onPress={doComment}
              loading={comment.isPending}
              disabled={busy && !comment.isPending}
            />
          </View>
        </Card>
      ) : null}

      <Text className="mb-2 text-lg font-bold text-slate-900">Talep geçmişi</Text>
      {updates.isLoading ? (
        <LoadingView />
      ) : (
        <Timeline updates={updates.data ?? []} myProfileId={me} />
      )}
    </Screen>
  );
}
