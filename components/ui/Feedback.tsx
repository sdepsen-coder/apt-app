import { ActivityIndicator, Text, View } from 'react-native';

import { Button } from './Button';

export function LoadingView({ message = 'Yükleniyor…' }: { message?: string }) {
  return (
    <View
      className="flex-1 items-center justify-center bg-slate-50 p-6"
      accessibilityLiveRegion="polite"
    >
      <ActivityIndicator size="large" color="#0f766e" />
      <Text className="mt-3 text-base text-slate-600">{message}</Text>
    </View>
  );
}

export function EmptyState({ title, message }: { title: string; message?: string }) {
  return (
    <View className="items-center rounded-2xl border border-dashed border-slate-300 bg-white p-8">
      <Text className="text-center text-lg font-semibold text-slate-800">{title}</Text>
      {message ? (
        <Text className="mt-2 text-center text-base text-slate-500">{message}</Text>
      ) : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View
      className="items-center rounded-2xl border border-red-200 bg-red-50 p-6"
      accessibilityRole="alert"
    >
      <Text className="text-center text-base text-red-800">{message}</Text>
      {onRetry ? (
        <Button
          title="Tekrar dene"
          variant="secondary"
          onPress={onRetry}
          className="mt-4 self-stretch"
        />
      ) : null}
    </View>
  );
}

/** Form üstünde gösterilen hata / bilgi bandı. */
export function Banner({ tone, message }: { tone: 'error' | 'success' | 'info'; message: string }) {
  const styles = {
    error: 'border-red-200 bg-red-50 text-red-800',
    success: 'border-green-200 bg-green-50 text-green-800',
    info: 'border-sky-200 bg-sky-50 text-sky-800',
  }[tone];
  const [border, bg, text] = styles.split(' ') as [string, string, string];
  return (
    <View
      className={`mb-4 rounded-xl border p-3 ${border} ${bg}`}
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
    >
      <Text className={`text-base ${text}`}>{message}</Text>
    </View>
  );
}

export function ComingSoon({ title, description }: { title: string; description: string }) {
  // TODO: modül ilgili geliştirme adımında gerçek ekranla değiştirilecek.
  return (
    <View className="gap-3">
      <Text className="text-2xl font-bold text-slate-900">{title}</Text>
      <EmptyState title="Bu bölüm hazırlanıyor" message={description} />
    </View>
  );
}

/** Yükleme ilerleme çubuğu (0–1). */
export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <View
      className="mb-2"
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: pct }}
    >
      <View className="h-3 overflow-hidden rounded-full bg-slate-200">
        <View className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
      </View>
      <Text className="mt-1 text-sm text-slate-600">
        {label ? `${label} ` : ''}%{pct}
      </Text>
    </View>
  );
}
