import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface ScreenProps {
  children: ReactNode;
  /** Kaydırılabilir içerik (varsayılan: true). */
  scroll?: boolean;
  /** Tab ekranlarında alt güvenli alan tab bar tarafından karşılanır. */
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  refreshing?: boolean;
  onRefresh?: () => void;
  className?: string;
}

export function Screen({
  children,
  scroll = true,
  edges = ['top', 'left', 'right'],
  refreshing,
  onRefresh,
  className = '',
}: ScreenProps) {
  return (
    <SafeAreaView edges={edges} className="flex-1 bg-slate-50">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            className="flex-1"
            contentContainerClassName={`px-5 pb-8 pt-4 ${className}`}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              onRefresh ? (
                <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} />
              ) : undefined
            }
          >
            {children}
          </ScrollView>
        ) : (
          <View className={`flex-1 px-5 pt-4 ${className}`}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
