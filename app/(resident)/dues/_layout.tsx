import { Stack } from 'expo-router';

export default function DuesLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: '#0f766e',
        headerTitleStyle: { fontWeight: '700' },
        headerBackTitle: 'Geri',
        contentStyle: { backgroundColor: '#f8fafc' },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Aidat ve Borçlar' }} />
      <Stack.Screen name="[id]/index" options={{ title: 'Aidat Detayı' }} />
      <Stack.Screen name="[id]/pay" options={{ title: 'Ödeme Bildir' }} />
      <Stack.Screen name="history" options={{ title: 'Ödeme Geçmişi' }} />
      <Stack.Screen name="payment/[id]" options={{ title: 'Ödeme Detayı' }} />
    </Stack>
  );
}
