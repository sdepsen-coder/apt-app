import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { Badge, ListRow } from '@/components/ui/Controls';
import { Screen } from '@/components/ui/Screen';
import { AnnouncementRow } from '@/features/announcements/components';
import { useAnnouncements } from '@/features/announcements/queries';
import { useAuthStore } from '@/features/auth/auth.store';
import { usePayments } from '@/features/dues/queries';
import { useRequests } from '@/features/maintenance/queries';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useCollectionReport } from '@/features/reports/queries';
import { monthStart, todayIso } from '@/lib/dates';
import { formatPeriod, formatTRY } from '@/lib/format';

export default function AdminHome() {
  const router = useRouter();
  const name = useAuthStore((s) => s.profile?.fullName);
  const month = monthStart(todayIso());
  const collection = useCollectionReport(month);
  const pending = usePayments({ status: 'pending' });
  const requests = useRequests();
  const announcements = useAnnouncements(3);

  const openRequests = (requests.data ?? []).filter(
    (r) => r.status !== 'completed' && r.status !== 'cancelled',
  );
  const unassigned = openRequests.filter((r) => r.status === 'open').length;
  const c = collection.data;
  const refreshing = collection.isRefetching || pending.isRefetching || requests.isRefetching;

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        void collection.refetch();
        void pending.refetch();
        void requests.refetch();
        void announcements.refetch();
      }}
    >
      <View className="mb-5 flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-base text-slate-500">Yönetici</Text>
          <Text className="text-2xl font-bold text-slate-900">{name || 'Özet'}</Text>
        </View>
        <NotificationBell role="admin" />
      </View>

      <Card className="mb-3">
        <CardTitle>{formatPeriod(month)} tahsilatı</CardTitle>
        {c && c.periodId ? (
          <>
            <Text className="text-3xl font-bold text-slate-900">
              %{String(c.rate).replace('.', ',')}
            </Text>
            <Text className="text-base text-slate-600">
              {formatTRY(c.totalCollected)} / {formatTRY(c.totalCharged)}
            </Text>
            {c.unitsOverdue > 0 ? (
              <Text className="mt-1 text-base text-red-700">{c.unitsOverdue} daire gecikmiş</Text>
            ) : null}
          </>
        ) : (
          <Text className="text-base text-slate-500">
            {collection.isLoading ? 'Yükleniyor…' : 'Bu ay için aidat tanımlanmadı.'}
          </Text>
        )}
        <View className="mt-3 flex-row gap-2">
          <Button
            title="Tahsilat durumu"
            variant="secondary"
            className="flex-1"
            onPress={() => router.push('/(admin)/finance/dues/collections')}
          />
          {!c?.periodId ? (
            <Button
              title="Aidat tanımla"
              className="flex-1"
              onPress={() => router.push('/(admin)/finance/dues/new')}
            />
          ) : null}
        </View>
      </Card>

      <ListRow
        title="Bekleyen dekontlar"
        subtitle="Onayınızı bekleyen ödeme bildirimleri"
        onPress={() => router.push('/(admin)/finance/payments')}
        right={
          <Badge
            tone={(pending.data?.length ?? 0) > 0 ? 'warning' : 'neutral'}
            label={String(pending.data?.length ?? 0)}
          />
        }
      />
      <ListRow
        title="Açık arızalar"
        subtitle={unassigned > 0 ? `${unassigned} talep henüz atanmadı` : 'Tüm talepler atanmış'}
        onPress={() => router.push('/(admin)/maintenance')}
        right={
          <Badge
            tone={unassigned > 0 ? 'warning' : 'neutral'}
            label={String(openRequests.length)}
          />
        }
      />
      <ListRow
        title="Raporlar"
        subtitle="Tahsilat, bakiye, gelir-gider, arıza"
        onPress={() => router.push('/(admin)/home/reports')}
        right={<Text className="text-2xl text-slate-400">›</Text>}
      />

      <View className="mb-2 mt-5 flex-row items-center justify-between">
        <Text className="text-lg font-bold text-slate-900">Son duyurular</Text>
        <Button
          title="Tümü"
          variant="ghost"
          onPress={() => router.push('/(admin)/home/announcements')}
        />
      </View>
      {(announcements.data ?? []).length === 0 ? (
        <Text className="mb-3 text-base text-slate-500">Henüz duyuru yok.</Text>
      ) : (
        announcements.data!.map((a) => (
          <AnnouncementRow
            key={a.id}
            announcement={a}
            onPress={() => router.push(`/(admin)/home/announcements/${a.id}`)}
          />
        ))
      )}
      <Button
        title="Duyuru oluştur"
        variant="secondary"
        onPress={() => router.push('/(admin)/home/announcements/new')}
        className="mt-2"
      />
    </Screen>
  );
}
