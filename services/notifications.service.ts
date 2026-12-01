import { AppError, toUserMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { mapNotification, type AppNotification, type NotificationRow } from '@/types/announcements';

function fail(error: unknown): never {
  throw new AppError(toUserMessage(error), error);
}

export async function listNotifications(limit = 60): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)
    .returns<NotificationRow[]>();
  if (error) fail(error);
  return (data ?? []).map(mapNotification);
}

export async function countUnread(): Promise<number> {
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('is_read', false);
  if (error) fail(error);
  return count ?? 0;
}

/** Yalnızca `is_read` kolonu güncellenebilir (kolon yetkisi + RLS). */
export async function markRead(id: string): Promise<void> {
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) fail(error);
}

export async function markAllRead(): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('is_read', false);
  if (error) fail(error);
}

/** Cihazın Expo push token'ını kaydeder (aynı token başka kullanıcıya aitse sahipliği devralır). */
export async function savePushToken(
  profileId: string,
  token: string,
  platform: 'ios' | 'android' | 'web',
): Promise<void> {
  const { error } = await supabase
    .from('push_tokens')
    .upsert({ profile_id: profileId, token, platform }, { onConflict: 'token' });
  if (error) fail(error);
}

export async function deletePushToken(token: string): Promise<void> {
  await supabase.from('push_tokens').delete().eq('token', token);
}
