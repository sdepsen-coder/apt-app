import { AppError, toUserMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import {
  mapAnnouncement,
  type Announcement,
  type AnnouncementRow,
  type Importance,
} from '@/types/announcements';

function fail(error: unknown): never {
  throw new AppError(toUserMessage(error), error);
}

/** RLS: sakin yalnızca yayınlanmış duyuruları, yönetici ileri tarihlileri de görür. */
export async function listAnnouncements(limit = 100): Promise<Announcement[]> {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .order('published_at', { ascending: false })
    .limit(limit)
    .returns<AnnouncementRow[]>();
  if (error) fail(error);
  return (data ?? []).map(mapAnnouncement);
}

export async function getAnnouncement(id: string): Promise<Announcement> {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .eq('id', id)
    .maybeSingle<AnnouncementRow>();
  if (error) fail(error);
  if (!data) throw new AppError('Duyuru bulunamadı.');
  return mapAnnouncement(data);
}

export async function createAnnouncement(p: {
  buildingId: string;
  title: string;
  body: string;
  importance: Importance;
  publishedAt: string;
  createdBy: string;
}): Promise<void> {
  const { error } = await supabase.from('announcements').insert({
    building_id: p.buildingId,
    title: p.title,
    body: p.body,
    importance: p.importance,
    published_at: p.publishedAt,
    created_by: p.createdBy,
  });
  if (error) fail(error);
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const { error } = await supabase.from('announcements').delete().eq('id', id);
  if (error) fail(error);
}
