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
      <Stack.Screen name="index" options={{ title: 'Atanan Arızalar' }} />
      <Stack.Screen name="[id]" options={{ title: 'Arıza Detayı' }} />
    </Stack>
  );
}
