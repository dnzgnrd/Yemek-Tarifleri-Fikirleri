/**
 * Site işletmeci / iletişim bilgileri — tek kaynak.
 * Yayına almadan [DOLDUR] alanlarını gerçek değerlerle değiştir.
 */
export const site = {
  /** İletişim e-postası (mailto ve yasal sayfalar) */
  contactEmail: '[DOLDUR]',

  /** Veri sorumlusu / işletmeci adı veya unvanı */
  operatorName: '[DOLDUR]',

  /**
   * Posta adresi. Boş bırakılırsa hiçbir sayfada adres satırı gösterilmez.
   */
  postalAddress: '',

  /** Web sunucusu erişim logu saklama (gizlilik §3) */
  accessLogRetention: '[DOLDUR]',

  /** Cloudflare kullanılıyor mu? (gizlilik §3) */
  cloudflareUsage: '[DOLDUR — Cloudflare kullanılıyor mu?]',

  /** Barındırma / CDN / e-posta sağlayıcı (gizlilik §4) */
  hostingProvider: '[DOLDUR]',

  /** Tarif/yorum yasal saklama (gizlilik §5) */
  contentLegalRetention: '[DOLDUR]',

  /** Uygulama güvenlik logu saklama (gizlilik §5) */
  appSecurityLogRetention: '[DOLDUR — örn. 30/90 gün]',

  /** Web erişim logu saklama — logrotate (gizlilik §5) */
  webAccessLogRetention: '[DOLDUR — örn. ~8 hafta]',

  /** Cloudflare log politikası notu (gizlilik §5; yoksa cloudflareUsage ile uyumlu bırak) */
  cloudflareLogPolicy: '[DOLDUR]',
} as const

export type SiteConfig = typeof site

/** Henüz doldurulmamış yapılandırma alanı mı? */
export function isSitePlaceholder(value: string): boolean {
  return value.includes('DOLDUR')
}
