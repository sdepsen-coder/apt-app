export type UserRole = 'admin' | 'resident' | 'vendor';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Yönetici',
  resident: 'Sakin',
  vendor: 'Teknisyen',
};

/** Rolün giriş sonrası açılış rotası. */
export const ROLE_HOME: Record<UserRole, '/(resident)/home' | '/(admin)/home' | '/(vendor)/home'> =
  {
    resident: '/(resident)/home',
    admin: '/(admin)/home',
    vendor: '/(vendor)/home',
  };
