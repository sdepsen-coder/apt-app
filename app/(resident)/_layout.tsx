import { Tabs } from 'expo-router';

import { tabIcon } from '@/components/navigation/tabIcon';
import { tabScreenOptions } from '@/components/navigation/tabScreenOptions';

export default function ResidentLayout() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen
        name="home"
        options={{ title: 'Ana Sayfa', tabBarIcon: tabIcon('home-outline') }}
      />
      <Tabs.Screen
        name="dues"
        options={{ title: 'Aidat', tabBarIcon: tabIcon('wallet-outline') }}
      />
      <Tabs.Screen
        name="maintenance"
        options={{ title: 'Arızalar', tabBarIcon: tabIcon('construct-outline') }}
      />
      <Tabs.Screen
        name="announcements"
        options={{ title: 'Duyurular', tabBarIcon: tabIcon('megaphone-outline') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profil', tabBarIcon: tabIcon('person-outline') }}
      />
      <Tabs.Screen name="notifications" options={{ href: null }} />
    </Tabs>
  );
}
