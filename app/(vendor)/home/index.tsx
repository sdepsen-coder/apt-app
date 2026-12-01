import { RequestList } from '@/features/maintenance/RequestList';

export default function VendorHome() {
  return (
    <RequestList
      detailHref={(id) => `/(vendor)/home/${id}`}
      emptyMessage="Size atanmış arıza yok."
    />
  );
}
