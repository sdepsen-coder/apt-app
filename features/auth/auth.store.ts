import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { toUserMessage } from '@/lib/errors';
import { getOnboardingSeen, setOnboardingSeen } from '@/lib/storage';
import * as authService from '@/services/auth.service';
import * as profileService from '@/services/profile.service';
import type { Profile } from '@/types/domain';

/**
 * loading      : oturum/profil henüz çözülmedi (splash görünür)
 * signedOut    : oturum yok
 * signedIn     : oturum + aktif profil var
 * inactive     : hesap yönetici tarafından pasife alınmış
 * profileError : oturum var ama profil yüklenemedi (ağ/RLS) — yeniden denenebilir
 */
export type AuthStatus = 'loading' | 'signedOut' | 'signedIn' | 'inactive' | 'profileError';

interface AuthState {
  status: AuthStatus;
  session: Session | null;
  profile: Profile | null;
  errorMessage: string | null;
  onboardingSeen: boolean;
  initialize: () => () => void;
  loadProfile: () => Promise<void>;
  setProfile: (profile: Profile) => void;
  markOnboardingSeen: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'loading',
  session: null,
  profile: null,
  errorMessage: null,
  onboardingSeen: false,

  initialize: () => {
    void getOnboardingSeen().then((seen) => set({ onboardingSeen: seen }));

    // onAuthStateChange kurulumda INITIAL_SESSION ile mevcut oturumu da bildirir.
    // Callback içinde Supabase çağrısı beklenmemeli (deadlock) => profil yüklemesi ertelenir.
    return authService.onAuthStateChange((_event, session) => {
      set({ session });
      if (!session) {
        set({ status: 'signedOut', profile: null, errorMessage: null });
        return;
      }
      setTimeout(() => void get().loadProfile(), 0);
    });
  },

  loadProfile: async () => {
    const session = get().session;
    if (!session) return;
    try {
      const profile = await profileService.fetchMyProfile(session.user.id);
      set({
        profile,
        status: profile.isActive ? 'signedIn' : 'inactive',
        errorMessage: null,
      });
    } catch (e) {
      set({ status: 'profileError', errorMessage: toUserMessage(e) });
    }
  },

  setProfile: (profile) => set({ profile }),

  markOnboardingSeen: async () => {
    set({ onboardingSeen: true });
    await setOnboardingSeen();
  },

  signOut: async () => {
    await authService.signOut();
    set({ session: null, profile: null, status: 'signedOut' });
  },
}));
