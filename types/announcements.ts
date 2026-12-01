export type Importance = 'normal' | 'important' | 'urgent';

export const IMPORTANCE_LABELS: Record<Importance, string> = {
  normal: 'Normal',
  important: 'Önemli',
  urgent: 'Acil',
};

export interface Announcement {
  id: string;
  buildingId: string;
  title: string;
  body: string;
  importance: Importance;
  publishedAt: string;
  createdBy: string | null;
}

export interface AnnouncementRow {
  id: string;
  building_id: string;
  title: string;
  body: string;
  importance: Importance;
  published_at: string;
  created_by: string | null;
}

export const mapAnnouncement = (r: AnnouncementRow): Announcement => ({
  id: r.id,
  buildingId: r.building_id,
  title: r.title,
  body: r.body,
  importance: r.importance,
  publishedAt: r.published_at,
  createdBy: r.created_by,
});

export type NotificationType = 'dues' | 'payment' | 'maintenance' | 'announcement' | 'system';

export interface AppNotification {
  id: string;
  title: string;
  body: string | null;
  type: NotificationType;
  relatedTable: string | null;
  relatedId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationRow {
  id: string;
  title: string;
  body: string | null;
  type: NotificationType;
  related_table: string | null;
  related_id: string | null;
  is_read: boolean;
  created_at: string;
}

export const mapNotification = (r: NotificationRow): AppNotification => ({
  id: r.id,
  title: r.title,
  body: r.body,
  type: r.type,
  relatedTable: r.related_table,
  relatedId: r.related_id,
  isRead: r.is_read,
  createdAt: r.created_at,
});
