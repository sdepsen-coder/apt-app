import { useState } from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

interface TextFieldProps extends Omit<TextInputProps, 'onChange'> {
  label: string;
  error?: string;
  hint?: string;
}

export function TextField({ label, error, hint, secureTextEntry, ...inputProps }: TextFieldProps) {
  const [hidden, setHidden] = useState(true);
  const isPassword = !!secureTextEntry;
  return (
    <View className="mb-4">
      <Text className="mb-1.5 text-sm font-medium text-slate-700">{label}</Text>
      <View
        className={`min-h-[52px] flex-row items-center rounded-xl border bg-white px-4 ${
          error ? 'border-red-500' : 'border-slate-300'
        }`}
      >
        <TextInput
          className="flex-1 py-3 text-base text-slate-900"
          placeholderTextColor="#94a3b8"
          secureTextEntry={isPassword && hidden}
          accessibilityLabel={label}
          {...inputProps}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Şifreyi göster' : 'Şifreyi gizle'}
            hitSlop={12}
          >
            <Text className="text-sm font-medium text-brand-700">
              {hidden ? 'Göster' : 'Gizle'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text className="mt-1 text-sm text-red-600" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text className="mt-1 text-sm text-slate-500">{hint}</Text>
      ) : null}
    </View>
  );
}

interface FormTextFieldProps<T extends FieldValues> extends Omit<
  TextFieldProps,
  'value' | 'error'
> {
  control: Control<T>;
  name: FieldPath<T>;
}

/** React Hook Form'a bağlı alan. */
export function FormTextField<T extends FieldValues>({
  control,
  name,
  ...props
}: FormTextFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          {...props}
          value={(field.value as string | undefined) ?? ''}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}
