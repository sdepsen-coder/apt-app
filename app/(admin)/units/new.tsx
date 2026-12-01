import { useRouter } from 'expo-router';

import { Banner, LoadingView } from '@/components/ui/Feedback';
import { Screen } from '@/components/ui/Screen';
import { toUnitPayload } from '@/features/units/schemas';
import { UnitForm } from '@/features/units/UnitForm';
import { useBuilding, useCreateUnit } from '@/features/units/queries';

export default function NewUnit() {
  const router = useRouter();
  const building = useBuilding();
  const create = useCreateUnit();

  if (building.isLoading) return <LoadingView />;
  if (!building.data) {
    return (
      <Screen edges={['left', 'right']}>
        <Banner tone="info" message="Önce apartman bilgilerini girmelisiniz." />
      </Screen>
    );
  }
  const buildingId = building.data.id;

  return (
    <Screen edges={['left', 'right']}>
      <UnitForm
        submitLabel="Daireyi kaydet"
        onSubmit={async (values) => {
          const id = await create.mutateAsync({ buildingId, payload: toUnitPayload(values) });
          router.replace(`/(admin)/units/${id}`);
        }}
      />
    </Screen>
  );
}
