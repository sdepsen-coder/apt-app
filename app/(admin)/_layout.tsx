import { Tabs } from 'expo-router';

import { tabIcon } from '@/components/navigation/tabIcon';
import { tabScreenOptions } from '@/components/navigation/tabScreenOptions';

export default function AdminLayout() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen
        name="home"
        options={{ title: 'Özet', tabBarIcon: tabIcon('speedometer-outline') }}
      />
      <Tabs.Screen
        name="units"
        options={{ title: 'Daireler', tabBarIcon: tabIcon('business-outline') }}
      />
      <Tabs.Screen
        name="finance"
        options={{ title: 'Mali', tabBarIcon: tabIcon('cash-outline') }}
      />
      <Tabs.Screen
        name="maintenance"
        options={{ title: 'Arızalar', tabBarIcon: tabIcon('construct-outline') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profil', tabBarIcon: tabIcon('person-outline') }}
      />
    </Tabs>
  );
}
