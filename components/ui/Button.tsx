import { ActivityIndicator, Pressable, Text } from 'react-native';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  className?: string;
}

const container: Record<Variant, string> = {
  primary: 'bg-brand-700 active:bg-brand-800',
  secondary: 'bg-white border border-slate-300 active:bg-slate-100',
  ghost: 'bg-transparent active:bg-slate-100',
  danger: 'bg-red-600 active:bg-red-700',
};
const label: Record<Variant, string> = {
  primary: 'text-white',
  secondary: 'text-slate-900',
  ghost: 'text-brand-700',
  danger: 'text-white',
};

/** Büyük dokunma alanı (min. 52px). */
export function Button({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  className = '',
}: ButtonProps) {
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={onPress}
      disabled={inactive}
      className={`min-h-[52px] flex-row items-center justify-center rounded-xl px-5 ${container[variant]} ${
        inactive ? 'opacity-50' : ''
      } ${className}`}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'primary' || variant === 'danger' ? '#fff' : '#0f766e'}
        />
      ) : (
        <Text className={`text-base font-semibold ${label[variant]}`}>{title}</Text>
      )}
    </Pressable>
  );
}
