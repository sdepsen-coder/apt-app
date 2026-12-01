import { useRouter } from 'expo-router';
import { Text } from 'react-native';

import { Badge, ListRow } from '@/components/ui/Controls';
import { Screen } from '@/components/ui/Screen';
import { usePayments } from '@/features/dues/queries';

const Chevron = () => <Text className="text-2xl text-slate-400">›</Text>;

export default function FinanceHub() {
  const router = useRouter();
  const pending = usePayments({ status: 'pending' });
  const pendingCount = pending.data?.length ?? 0;

  return (
    <Screen
      edges={['left', 'right']}
      refreshing={pending.isRefetching}
      onRefresh={() => void pending.refetch()}
    >
      <Text className="mb-2 mt-1 text-lg font-bold text-slate-900">Aidat ve tahsilat</Text>
      <ListRow
        title="Ödeme bildirimleri"
        subtitle="Dekont onayı / reddi"
        onPress={() => router.push('/(admin)/finance/payments')}
        right={
          pendingCount > 0 ? (
            <Badge tone="warning" label={`${pendingCount} bekliyor`} />
          ) : (
            <Chevron />
          )
        }
      />
      <ListRow
        title="Tahsilat durumu"
        subtitle="Tüm dairelerin aidat durumu"
        onPress={() => router.push('/(admin)/finance/dues/collections')}
        right={<Chevron />}
      />
      <ListRow
        title="Aidat tanımla"
        subtitle="Aylık tahakkuk oluştur"
        onPress={() => router.push('/(admin)/finance/dues/new')}
        right={<Chevron />}
      />
      <ListRow
        title="Ek borç ekle"
        subtitle="Su, otopark, özel gider"
        onPress={() => router.push('/(admin)/finance/dues/extra')}
        right={<Chevron />}
      />

      <Text className="mb-2 mt-5 text-lg font-bold text-slate-900">Gelir ve gider</Text>
      <ListRow
        title="Gelir – gider listesi"
        subtitle="Aylık özet ve kayıtlar"
        onPress={() => router.push('/(admin)/finance/ledger')}
        right={<Chevron />}
      />
      <ListRow
        title="Gider ekle"
        subtitle="Fatura / fiş ile"
        onPress={() => router.push('/(admin)/finance/expenses/new')}
        right={<Chevron />}
      />
      <ListRow
        title="Gelir ekle"
        subtitle="Ceza, kira, diğer gelir"
        onPress={() => router.push('/(admin)/finance/income-new')}
        right={<Chevron />}
      />
    </Screen>
  );
}
