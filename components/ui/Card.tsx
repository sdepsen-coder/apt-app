import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <View className={`rounded-2xl border border-slate-200 bg-white p-4 ${className}`}>
      {children}
    </View>
  );
}

export function CardTitle({ children }: { children: ReactNode }) {
  return <Text className="mb-1 text-sm font-medium text-slate-500">{children}</Text>;
}
