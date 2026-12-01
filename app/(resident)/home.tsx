import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { Badge, ListRow } from '@/components/ui/Controls';
import { Banner } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { AnnouncementRow } from '@/features/announcements/components';
import { useAnnouncements } from '@/features/announcements/queries';
import { useAuthStore } from '@/features/auth/auth.store';
import { useCharges } from '@/features/dues/queries';
import { summarizeCharges } from '@/features/dues/selectors';
import { StatusBadge } from '@/features/maintenance/components';
import { useRequests } from '@/features/maintenance/queries';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useUnits } from '@/features/units/queries';
import { todayIso } from '@/lib/dates';
import { toUserMessage } from '@/lib/errors';
import { formatTRY } from '@/lib/format';

export default function ResidentHome() {
  const router = useRouter();
  const name = useAuthStore((s) => s.profile?.fullName);
  const units = useUnits();
  const charges = useCharges();
  const requests = useRequests();
  const announcements = useAnnouncements(3);
  const summary = useMemo(() => summarizeCharges(charges.data ?? [], todayIso()), [charges.data]);

  const active = (requests.data ?? []).filter(
    (r) => r.status !== 'completed' && r.status !== 'cancelled',
  );
  const noUnit = !units.isLoading && !units.isError && (units.data ?? []).length === 0;
  const refreshing = charges.isRefetching || requests.isRefetching || units.isRefetching;

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        void units.refetch();
        void charges.refetch();
        void requests.refetch();
        void announcements.refetch();
      }}
    >
      <View className="mb-5 flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-base text-slate-500">Merhaba,</Text>
          <Text className="text-2xl font-bold text-slate-900">{name || 'Hoş geldiniz'}</Text>
        </View>
        <NotificationBell role="resident" />
      </View>

      {noUnit ? (
        <Banner
          tone="info"
          message="Henüz bir daireye atanmadınız. Apartman yöneticisi sizi dairenize atadığında aidat ve arıza bilgileriniz burada görünecek."
        />
      ) : null}
      {charges.isError ? <Banner tone="error" message={toUserMessage(charges.error)} /> : null}

      <Card className="mb-3">
        <CardTitle>Bu ay ne kadar ödeyeceğim?</CardTitle>
        <Text className="text-4xl font-bold text-slate-900">{formatTRY(summary.dueNow)}</Text>
        {summary.overdueCount > 0 ? (
          <Text className="mt-1 text-base text-red-700">
            {summary.overdueCount} gecikmiş borç var ({formatTRY(summary.overdue)})
          </Text>
        ) : summary.dueNow === 0 ? (
          <Text className="mt-1 text-base text-green-700">Şu an ödenecek borcunuz yok 🎉</Text>
        ) : null}
        {summary.awaitingApproval > 0 ? (
          <Text className="mt-1 text-base text-brand-700">
            {formatTRY(summary.awaitingApproval)} ödeme onay bekliyor
          </Text>
        ) : null}
        <Text className="mt-2 text-sm text-slate-500">
          Toplam açık borç: {formatTRY(summary.totalOpen)}
        </Text>
        <Button
          title={summary.dueNow > 0 ? 'Aidatlarım / ödeme bildir' : 'Aidat geçmişim'}
          onPress={() => router.push('/(resident)/dues')}
          className="mt-3"
        />
      </Card>

      <Card className="mb-3">
        <CardTitle>Arızalarım</CardTitle>
        {active.length === 0 ? (
          <Text className="text-base text-slate-500">Açık arıza talebiniz yok.</Text>
        ) : (
          <>
            <Text className="mb-2 text-2xl font-bold text-slate-900">
              {active.length} açık talep
            </Text>
            {active.slice(0, 2).map((r) => (
              <View key={r.id} className="flex-row items-center justify-between py-1.5">
                <Text className="mr-2 flex-1 text-base text-slate-800" numberOfLines={1}>
                  {r.title}
                </Text>
                <StatusBadge status={r.status} />
              </View>
            ))}
          </>
        )}
        <View className="mt-3 flex-row gap-2">
          <Button
            title="Taleplerim"
            variant="secondary"
            className="flex-1"
            onPress={() => router.push('/(resident)/maintenance')}
          />
          <Button
            title="Arıza bildir"
            className="flex-1"
            onPress={() => router.push('/(resident)/maintenance/new')}
          />
        </View>
      </Card>

      <View className="mb-2 mt-3 flex-row items-center justify-between">
        <Text className="text-lg font-bold text-slate-900">Son duyurular</Text>
        <Button
          title="Tümü"
          variant="ghost"
          onPress={() => router.push('/(resident)/announcements')}
        />
      </View>
      {(announcements.data ?? []).length === 0 ? (
        <ListRow title="Henüz duyuru yok" right={<Badge label="—" />} />
      ) : (
        announcements.data!.map((a) => (
          <AnnouncementRow
            key={a.id}
            announcement={a}
            onPress={() => router.push(`/(resident)/announcements/${a.id}`)}
          />
        ))
      )}
    </Screen>
  );
}
