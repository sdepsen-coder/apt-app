import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import type { UserRole } from '@/constants/roles';
import { useUnreadCount } from './queries';
import { notificationsHref } from './routing';

export function NotificationBell({ role }: { role: UserRole }) {
  const router = useRouter();
  const unread = useUnreadCount().data ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `Bildirimler, ${unread} okunmamış` : 'Bildirimler'}
      onPress={() => router.push(notificationsHref(role))}
      hitSlop={8}
      className="h-12 w-12 items-center justify-center rounded-full bg-white"
    >
      <Ionicons name="notifications-outline" size={24} color="#0f172a" />
      {unread > 0 ? (
        <View className="absolute right-1 top-1 min-w-[20px] items-center rounded-full bg-red-600 px-1">
          <Text className="text-xs font-bold text-white">{unread > 9 ? '9+' : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}
