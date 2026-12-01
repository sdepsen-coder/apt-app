import { Stack } from 'expo-router';

export default function AdminHomeLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: '#0f766e',
        headerTitleStyle: { fontWeight: '700' },
        headerBackTitle: 'Geri',
        contentStyle: { backgroundColor: '#f8fafc' },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="announcements/index" options={{ title: 'Duyurular' }} />
      <Stack.Screen name="announcements/new" options={{ title: 'Yeni Duyuru' }} />
      <Stack.Screen name="announcements/[id]" options={{ title: 'Duyuru' }} />
      <Stack.Screen name="notifications" options={{ title: 'Bildirimler' }} />
      <Stack.Screen name="reports" options={{ title: 'Raporlar' }} />
    </Stack>
  );
}
