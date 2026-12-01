import * as Linking from 'expo-linking';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';

import { AppError, toUserMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

function fail(error: unknown): never {
  throw new AppError(toUserMessage(error), error);
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) fail(error);
}

export interface SignUpParams {
  email: string;
  password: string;
  fullName: string;
  /** `+905xxxxxxxxx` biçiminde normalize edilmiş telefon (opsiyonel). */
  phone?: string | null;
}

/**
 * Kayıt her zaman `resident` rolüyle profil oluşturur (rol DB trigger'ında sabittir).
 * Yönetici/teknisyen rolünü yalnızca yönetici verebilir.
 * E-posta doğrulaması açıksa `needsEmailConfirmation` true döner.
 */
export async function signUp(params: SignUpParams): Promise<{ needsEmailConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: { data: { full_name: params.fullName.trim(), phone: params.phone ?? null } },
  });
  if (error) fail(error);
  // Aynı e-posta kayıtlıysa Supabase (e-posta numaralandırmayı önlemek için) hata yerine
  // identities'i boş bir kullanıcı döner.
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    throw new AppError('Bu e-posta adresiyle zaten bir hesap var.');
  }
  return { needsEmailConfirmation: data.session === null };
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) fail(error);
}

/** Şifre sıfırlama e-postası gönderir; bağlantı uygulamadaki `reset-password` ekranını açar. */
export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: Linking.createURL('reset-password'),
  });
  if (error) fail(error);
}

/**
 * Şifre sıfırlama deep link'inden kurtarma oturumunu açar.
 * PKCE akışında `?code=...`, eski/implicit akışta `#access_token=...&refresh_token=...` gelir.
 */
export async function startPasswordRecoveryFromUrl(url: string): Promise<void> {
  const parsed = new URL(url);
  const code = parsed.searchParams.get('code');
  const hash = new URLSearchParams(parsed.hash.replace(/^#/, ''));
  const errorDescription =
    parsed.searchParams.get('error_description') ?? hash.get('error_description');
  if (errorDescription) {
    throw new AppError(
      'Şifre sıfırlama bağlantısı geçersiz veya süresi dolmuş. Lütfen yeniden isteyin.',
    );
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) fail(error);
    return;
  }
  const accessToken = hash.get('access_token');
  const refreshToken = hash.get('refresh_token');
  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) fail(error);
    return;
  }
  throw new AppError('Şifre sıfırlama bağlantısı geçersiz. Lütfen yeniden isteyin.');
}

export async function updatePassword(newPassword: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) fail(error);
}

export function onAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
): () => void {
  const { data } = supabase.auth.onAuthStateChange(callback);
  return () => data.subscription.unsubscribe();
}
