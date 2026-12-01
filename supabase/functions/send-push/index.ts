// Supabase Edge Function: `notifications` tablosuna satır eklenince Expo Push ile bildirim gönderir.
//
// Kurulum (README'de ayrıntılı):
//   1. supabase functions deploy send-push --no-verify-jwt
//   2. supabase secrets set PUSH_WEBHOOK_SECRET=<uzun-rastgele-metin>
//   3. Dashboard → Database → Webhooks: tablo `notifications`, olay INSERT, tür "Supabase Edge Function"
//      → send-push; HTTP header: `x-webhook-secret: <aynı metin>`
//
// SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY ortamda otomatik tanımlıdır.
// Service role anahtarı yalnızca bu sunucu tarafı fonksiyonda kullanılır; istemciye asla verilmez.
import { createClient } from 'npm:@supabase/supabase-js@2';

interface NotificationRecord {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  type: string;
  related_table: string | null;
  related_id: string | null;
  send_push: boolean;
}

interface ExpoTicket {
  status: 'ok' | 'error';
  details?: { error?: string };
}

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

Deno.serve(async (req: Request): Promise<Response> => {
  const secret = Deno.env.get('PUSH_WEBHOOK_SECRET');
  if (!secret || req.headers.get('x-webhook-secret') !== secret) {
    return new Response('Unauthorized', { status: 401 });
  }

  const payload = (await req.json()) as { type?: string; record?: NotificationRecord };
  const record = payload.record;
  if (payload.type !== 'INSERT' || !record || !record.send_push) {
    return Response.json({ skipped: true });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { data: tokens, error } = await supabase
    .from('push_tokens')
    .select('token')
    .eq('profile_id', record.user_id);
  if (error) return new Response(error.message, { status: 500 });
  if (!tokens || tokens.length === 0) return Response.json({ sent: 0 });

  const messages = tokens.map((t: { token: string }) => ({
    to: t.token,
    title: record.title,
    body: record.body ?? undefined,
    sound: 'default',
    channelId: 'default',
    data: { relatedTable: record.related_table, relatedId: record.related_id, type: record.type },
  }));

  const res = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(messages),
  });
  if (!res.ok) return new Response(`Expo push hatası: ${res.status}`, { status: 502 });

  // Artık geçersiz olan cihaz token'larını temizle
  const { data: tickets } = (await res.json()) as { data: ExpoTicket[] };
  const dead = tokens
    .filter(
      (_: unknown, i: number) =>
        tickets[i]?.status === 'error' && tickets[i]?.details?.error === 'DeviceNotRegistered',
    )
    .map((t: { token: string }) => t.token);
  if (dead.length > 0) await supabase.from('push_tokens').delete().in('token', dead);

  return Response.json({ sent: messages.length - dead.length, removed: dead.length });
});
