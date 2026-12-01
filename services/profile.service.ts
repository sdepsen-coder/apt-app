import { AppError, toUserMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { mapProfile, type Profile, type ProfileRow } from '@/types/domain';

export async function fetchMyProfile(authUserId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('auth_user_id', authUserId)
    .maybeSingle<ProfileRow>();
  if (error) throw new AppError(toUserMessage(error), error);
  if (!data) throw new AppError('Profil bulunamadı. Lütfen çıkış yapıp tekrar giriş yapın.');
  return mapProfile(data);
}

export async function updateMyProfile(
  profileId: string,
  patch: { fullName: string; phone: string | null },
): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ full_name: patch.fullName.trim(), phone: patch.phone })
    .eq('id', profileId)
    .select('*')
    .single<ProfileRow>();
  if (error) throw new AppError(toUserMessage(error), error);
  return mapProfile(data);
}
