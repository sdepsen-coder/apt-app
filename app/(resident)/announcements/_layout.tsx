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
      <Stack.Screen name="index" options={{ title: 'Duyurular' }} />
      <Stack.Screen name="[id]" options={{ title: 'Duyuru' }} />
    </Stack>
  );
}
