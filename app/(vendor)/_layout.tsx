import { Tabs } from 'expo-router';

import { tabIcon } from '@/components/navigation/tabIcon';
import { tabScreenOptions } from '@/components/navigation/tabScreenOptions';

export default function VendorLayout() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen
        name="home"
        options={{ title: 'Görevlerim', tabBarIcon: tabIcon('construct-outline') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profil', tabBarIcon: tabIcon('person-outline') }}
      />
      <Tabs.Screen
        name="notifications"
        options={{ title: 'Bildirimler', tabBarIcon: tabIcon('notifications-outline') }}
      />
    </Tabs>
  );
}
