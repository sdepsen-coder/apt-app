import { Stack } from 'expo-router';

export default function FinanceLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: '#0f766e',
        headerTitleStyle: { fontWeight: '700' },
        headerBackTitle: 'Geri',
        contentStyle: { backgroundColor: '#f8fafc' },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Mali İşlemler' }} />
      <Stack.Screen name="payments/index" options={{ title: 'Ödeme Bildirimleri' }} />
      <Stack.Screen name="payments/[id]" options={{ title: 'Ödeme Onayı' }} />
      <Stack.Screen name="dues/new" options={{ title: 'Aidat Tanımla' }} />
      <Stack.Screen name="dues/collections" options={{ title: 'Tahsilat Durumu' }} />
      <Stack.Screen name="dues/extra" options={{ title: 'Ek Borç Ekle' }} />
      <Stack.Screen name="expenses/new" options={{ title: 'Gider Ekle' }} />
      <Stack.Screen name="expenses/[id]" options={{ title: 'Gider Detayı' }} />
      <Stack.Screen name="income-new" options={{ title: 'Gelir Ekle' }} />
      <Stack.Screen name="ledger" options={{ title: 'Gelir – Gider' }} />
    </Stack>
  );
}
