import { Stack } from 'expo-router';

export default function UnitsLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: '#0f766e',
        headerTitleStyle: { fontWeight: '700' },
        headerBackTitle: 'Geri',
        contentStyle: { backgroundColor: '#f8fafc' },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Daireler' }} />
      <Stack.Screen name="new" options={{ title: 'Yeni Daire' }} />
      <Stack.Screen name="[id]/index" options={{ title: 'Daire Detayı' }} />
      <Stack.Screen name="[id]/edit" options={{ title: 'Daireyi Düzenle' }} />
      <Stack.Screen name="[id]/assign" options={{ title: 'Kişi Ata' }} />
      <Stack.Screen name="building" options={{ title: 'Apartman Bilgileri' }} />
      <Stack.Screen name="users/index" options={{ title: 'Kullanıcılar' }} />
      <Stack.Screen name="users/[id]" options={{ title: 'Kullanıcı' }} />
    </Stack>
  );
}
