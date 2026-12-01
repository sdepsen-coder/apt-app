import { useLocalSearchParams, useRouter } from 'expo-router';

import { ErrorState, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { toUnitPayload, type UnitFormValues } from '@/features/units/schemas';
import { UnitForm } from '@/features/units/UnitForm';
import { useUnit, useUpdateUnit } from '@/features/units/queries';
import { toUserMessage } from '@/lib/errors';

export default function EditUnit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const unit = useUnit(id);
  const update = useUpdateUnit();

  if (unit.isLoading) return <LoadingView />;
  if (unit.isError || !unit.data) {
    return (
      <Screen edges={['left', 'right']}>
        <ErrorState message={toUserMessage(unit.error)} onRetry={() => void unit.refetch()} />
      </Screen>
    );
  }
  const u = unit.data;
  const initial: UnitFormValues = {
    block: u.block ?? '',
    floor: u.floor === null ? '' : String(u.floor),
    doorNo: u.doorNo,
    unitType: u.unitType ?? '',
    areaM2: u.areaM2 === null ? '' : String(u.areaM2).replace('.', ','),
    monthlyDuesAmount:
      u.monthlyDuesAmount === null ? '' : String(u.monthlyDuesAmount).replace('.', ','),
    isActive: u.isActive,
  };

  return (
    <Screen edges={['left', 'right']}>
      <UnitForm
        initial={initial}
        submitLabel="Değişiklikleri kaydet"
        onSubmit={async (values) => {
          await update.mutateAsync({ id, payload: toUnitPayload(values) });
          router.back();
        }}
      />
    </Screen>
  );
}
