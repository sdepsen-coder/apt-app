export type MaintenanceCategory =
  'electricity' | 'water' | 'elevator' | 'door' | 'heating' | 'cleaning' | 'security' | 'other';
export type MaintenancePriority = 'low' | 'normal' | 'high' | 'urgent';
export type MaintenanceStatus = 'open' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';

export const CATEGORY_LABELS: Record<MaintenanceCategory, string> = {
  electricity: 'Elektrik',
  water: 'Su',
  elevator: 'Asansör',
  door: 'Kapı',
  heating: 'Isıtma',
  cleaning: 'Temizlik',
  security: 'Güvenlik',
  other: 'Diğer',
};
export const PRIORITY_LABELS: Record<MaintenancePriority, string> = {
  low: 'Düşük',
  normal: 'Normal',
  high: 'Yüksek',
  urgent: 'Acil',
};
export const STATUS_LABELS: Record<MaintenanceStatus, string> = {
  open: 'Açık',
  assigned: 'Atandı',
  in_progress: 'İşlemde',
  completed: 'Tamamlandı',
  cancelled: 'İptal',
};

export interface MaintenanceRequest {
  id: string;
  buildingId: string;
  unitId: string | null;
  createdBy: string;
  title: string;
  description: string;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  assignedTo: string | null;
  photoPath: string | null;
  completedAt: string | null;
  createdAt: string;
  unit: { block: string | null; doorNo: string } | null;
  creatorName: string | null;
  assigneeName: string | null;
}

export interface MaintenanceUpdate {
  id: string;
  requestId: string;
  userId: string;
  message: string | null;
  photoPath: string | null;
  status: MaintenanceStatus | null;
  createdAt: string;
  authorName: string | null;
}

export interface MaintenanceRequestRow {
  id: string;
  building_id: string;
  unit_id: string | null;
  created_by: string;
  title: string;
  description: string;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  assigned_to: string | null;
  photo_url: string | null;
  completed_at: string | null;
  created_at: string;
  unit?: { block: string | null; door_no: string } | null;
  creator?: { full_name: string } | null;
  assignee?: { full_name: string } | null;
}

export interface MaintenanceUpdateRow {
  id: string;
  maintenance_request_id: string;
  user_id: string;
  message: string | null;
  photo_url: string | null;
  status: MaintenanceStatus | null;
  created_at: string;
  author?: { full_name: string } | null;
}

export function mapRequest(r: MaintenanceRequestRow): MaintenanceRequest {
  return {
    id: r.id,
    buildingId: r.building_id,
    unitId: r.unit_id,
    createdBy: r.created_by,
    title: r.title,
    description: r.description,
    category: r.category,
    priority: r.priority,
    status: r.status,
    assignedTo: r.assigned_to,
    photoPath: r.photo_url,
    completedAt: r.completed_at,
    createdAt: r.created_at,
    unit: r.unit ? { block: r.unit.block, doorNo: r.unit.door_no } : null,
    creatorName: r.creator?.full_name ?? null,
    assigneeName: r.assignee?.full_name ?? null,
  };
}

export function mapUpdate(r: MaintenanceUpdateRow): MaintenanceUpdate {
  return {
    id: r.id,
    requestId: r.maintenance_request_id,
    userId: r.user_id,
    message: r.message,
    photoPath: r.photo_url,
    status: r.status,
    createdAt: r.created_at,
    authorName: r.author?.full_name ?? null,
  };
}
