import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import type { UserRole } from '@/constants/roles';
import * as service from '@/services/notifications.service';
import { notificationHref } from './routing';

// Uygulama açıkken de bildirim banner'ı göster.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** İzin ister, Expo push token'ı alır ve kaydeder. Başarısızlık uygulamayı etkilemez. */
export async function registerForPush(profileId: string): Promise<string | null> {
  try {
    if (!Device.isDevice) return null; // simülatörde push yok

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Genel',
        importance: AndroidImportance.HIGH,
      });
    }
    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return null;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) {
      // TODO: `eas init` ile EAS projesi oluşturulmalı; aksi halde push token alınamaz.
      console.warn('[push] EAS projectId tanımlı değil; push kaydı atlandı.');
      return null;
    }
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await service.savePushToken(
      profileId,
      token,
      Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
    );
    return token;
  } catch (e) {
    console.warn('[push] kayıt başarısız', e);
    return null;
  }
}

/** Oturum açık kullanıcı için push kaydı + bildirime dokununca ilgili ekrana gitme. */
export function usePushSetup(profileId: string | undefined, role: UserRole | undefined) {
  const router = useRouter();

  useEffect(() => {
    if (profileId) void registerForPush(profileId);
  }, [profileId]);

  useEffect(() => {
    if (!role) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const data = response?.notification.request.content.data as
        { relatedTable?: string; relatedId?: string } | undefined;
      const href = notificationHref(role, data?.relatedTable ?? null, data?.relatedId ?? null);
      if (!href) return;
      // Soğuk açılışta navigatör henüz hazır olmayabilir: bir sonraki turda dene, hata uygulamayı düşürmesin.
      setTimeout(() => {
        try {
          router.push(href);
        } catch (e) {
          console.warn('[push] bildirim yönlendirmesi başarısız', e);
        }
      }, 300);
    };
    // Uygulama kapalıyken bildirimle açıldıysa
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [role, router]);
}
