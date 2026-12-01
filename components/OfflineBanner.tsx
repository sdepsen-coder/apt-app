import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useIsOnline } from '@/hooks/useIsOnline';

export function OfflineBanner() {
  const online = useIsOnline();
  const insets = useSafeAreaInsets();
  if (online) return null;
  return (
    <View
      style={{ paddingTop: insets.top + 6 }}
      className="bg-amber-500 px-4 pb-2"
      accessibilityRole="alert"
    >
      <Text className="text-center text-sm font-medium text-white">
        İnternet bağlantısı yok. Bağlantı geri geldiğinde veriler güncellenecek.
      </Text>
    </View>
  );
}
