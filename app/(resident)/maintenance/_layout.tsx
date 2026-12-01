import { Stack } from 'expo-router';

export default function Layout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: '#0f766e',
        headerTitleStyle: { fontWeight: '700' },
        headerBackTitle: 'Geri',
        contentStyle: { backgroundColor: '#f8fafc' },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Arıza Taleplerim' }} />
      <Stack.Screen name="new" options={{ title: 'Yeni Arıza Bildirimi' }} />
      <Stack.Screen name="[id]" options={{ title: 'Arıza Detayı' }} />
    </Stack>
  );
}
