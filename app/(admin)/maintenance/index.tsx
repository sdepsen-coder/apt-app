import { RequestList } from '@/features/maintenance/RequestList';

export default function AdminMaintenance() {
  return (
    <RequestList
      detailHref={(id) => `/(admin)/maintenance/${id}`}
      emptyMessage="Bu filtrede arıza talebi yok."
    />
  );
}
