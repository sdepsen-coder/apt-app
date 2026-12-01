import { RequestList } from '@/features/maintenance/RequestList';

export default function ResidentMaintenance() {
  return (
    <RequestList
      detailHref={(id) => `/(resident)/maintenance/${id}`}
      newHref="/(resident)/maintenance/new"
      emptyMessage="Bu filtrede arıza talebiniz yok."
    />
  );
}
