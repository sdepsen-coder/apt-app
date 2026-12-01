import { Pressable, Switch, Text, TextInput, View } from 'react-native';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

interface ChipOption<T extends string> {
  value: T;
  label: string;
}

/** Tek seçimli chip grubu (büyük dokunma alanı). */
export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: ChipOption<T>[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <View className="mb-4">
      {label ? <Text className="mb-1.5 text-sm font-medium text-slate-700">{label}</Text> : null}
      <View className="flex-row flex-wrap gap-2">
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onChange(o.value)}
              className={`min-h-[44px] justify-center rounded-full border px-4 ${
                selected ? 'border-brand-700 bg-brand-700' : 'border-slate-300 bg-white'
              }`}
            >
              <Text
                className={`text-base font-medium ${selected ? 'text-white' : 'text-slate-700'}`}
              >
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function SwitchRow({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  return (
    <View className="mb-4 min-h-[52px] flex-row items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2">
      <View className="flex-1">
        <Text className="text-base text-slate-900">{label}</Text>
        {description ? <Text className="text-sm text-slate-500">{description}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        accessibilityLabel={label}
        trackColor={{ true: '#0f766e', false: '#cbd5e1' }}
      />
    </View>
  );
}

export function FormSwitch<T extends FieldValues>({
  control,
  name,
  ...props
}: {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  description?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <SwitchRow {...props} value={Boolean(field.value)} onValueChange={field.onChange} />
      )}
    />
  );
}

export function FormChips<T extends FieldValues, V extends string>({
  control,
  name,
  options,
  label,
}: {
  control: Control<T>;
  name: FieldPath<T>;
  options: ChipOption<V>[];
  label?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <ChipGroup
          options={options}
          value={field.value as V}
          onChange={field.onChange}
          label={label}
        />
      )}
    />
  );
}

export function SearchInput({
  value,
  onChangeText,
  placeholder = 'Ara…',
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <View className="mb-3 min-h-[48px] flex-row items-center rounded-xl border border-slate-300 bg-white px-4">
      <TextInput
        className="flex-1 py-2.5 text-base text-slate-900"
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
        accessibilityLabel={placeholder}
      />
    </View>
  );
}

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'brand';

const TONES: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-700',
  success: 'bg-green-100 text-green-800',
  warning: 'bg-amber-100 text-amber-800',
  danger: 'bg-red-100 text-red-800',
  brand: 'bg-brand-100 text-brand-800',
};

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const [bg, fg] = TONES[tone].split(' ') as [string, string];
  return (
    <View className={`self-start rounded-full px-2.5 py-1 ${bg}`}>
      <Text className={`text-xs font-semibold ${fg}`}>{label}</Text>
    </View>
  );
}

/** Dokunulabilir liste satırı. */
export function ListRow({
  title,
  subtitle,
  right,
  onPress,
  children,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      disabled={!onPress}
      className="mb-2 min-h-[64px] justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 active:bg-slate-50"
    >
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1">
          <Text className="text-base font-semibold text-slate-900">{title}</Text>
          {subtitle ? <Text className="mt-0.5 text-sm text-slate-500">{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </Pressable>
  );
}
