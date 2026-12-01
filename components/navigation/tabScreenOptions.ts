import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

export const tabScreenOptions: NonNullable<ComponentProps<typeof Tabs>['screenOptions']> = {
  headerShown: false,
  tabBarActiveTintColor: '#0f766e',
  tabBarInactiveTintColor: '#64748b',
  tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
  tabBarStyle: { height: 64, paddingTop: 6, paddingBottom: 8 },
};
