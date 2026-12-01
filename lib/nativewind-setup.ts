import { cssInterop } from 'nativewind';
import { Link } from 'expo-router';

/**
 * NativeWind yalnızca kendi kaydettiği bileşenlere `className` uygular
 * (RN çekirdeği ve safe-area SafeAreaView zaten kayıtlı). expo-router `Link` kayıtlı değildir;
 * kaydedilmezse giriş/kayıt ekranlarındaki bağlantılar stilsiz görünür.
 */
cssInterop(Link, { className: 'style' });
