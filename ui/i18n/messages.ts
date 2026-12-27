export type Locale = "tr" | "en";

export const MESSAGES = {
  tr: {
    appTitle: "Otel Yönetim Platformu",
    states: {
      loading: "Yükleniyor...",
      empty: "Gösterilecek kayıt bulunamadı.",
      errorTitle: "Bir hata oluştu",
      retry: "Tekrar Dene",
      unauthorizedTitle: "Yetkisiz Erişim",
      unauthorizedDesc: "Bu ekranı görüntülemek için gerekli yetkiye sahip değilsiniz."
    },
    auth: {
      loginTitle: "Güvenli Oturum Açma",
      tabPassword: "E-posta & Parola",
      tabPin: "Vardiya PIN Değişimi",
      email: "E-posta",
      password: "Parola",
      totpCode: "TOTP Doğrulama Kodu (6 hane)",
      deviceCode: "Kayıtlı Cihaz Kodu",
      pinCode: "Vardiya PIN (4-6 hane)",
      submitLogin: "Giriş Yap",
      submitPin: "Kullanıcı Değiştir",
      mfaNotice: "Yönetici ve muhasebe rollerinde TOTP MFA zorunludur."
    },
    sessions: {
      title: "Aktif Oturumlar",
      subtitle: "Hesabınıza bağlı tüm oturumları görüntüleyin ve uzaktan sonlandırın.",
      revoke: "Oturumu Sonlandır",
      revoked: "Sonlandırıldı",
      active: "Aktif"
    },
    platform: {
      title: "Platform Yöneticisi Destek Erişimi",
      subtitle: "Otel verisine yalnızca gerekçeli, süreli ve denetim izli erişim verilir.",
      reasonLabel: "Erişim Gerekçesi",
      durationLabel: "Süre (Dakika, maks. 120)",
      grantButton: "Geçici Erişim Başlat"
    }
  },
  en: {
    appTitle: "Hotel Management Platform",
    states: {
      loading: "Loading...",
      empty: "No records found.",
      errorTitle: "An error occurred",
      retry: "Retry",
      unauthorizedTitle: "Unauthorized",
      unauthorizedDesc: "You do not have permission to view this screen."
    },
    auth: {
      loginTitle: "Secure Sign In",
      tabPassword: "Email & Password",
      tabPin: "Shift PIN Switch",
      email: "Email",
      password: "Password",
      totpCode: "TOTP Verification Code (6 digits)",
      deviceCode: "Registered Device Code",
      pinCode: "Shift PIN (4-6 digits)",
      submitLogin: "Sign In",
      submitPin: "Switch User",
      mfaNotice: "TOTP MFA is mandatory for manager and accounting roles."
    },
    sessions: {
      title: "Active Sessions",
      subtitle: "View and remotely revoke all sessions linked to your account.",
      revoke: "Revoke Session",
      revoked: "Revoked",
      active: "Active"
    },
    platform: {
      title: "Platform Admin Support Access",
      subtitle: "Access to property data is strictly justified, time-limited, and audited.",
      reasonLabel: "Access Reason",
      durationLabel: "Duration (Minutes, max 120)",
      grantButton: "Start Temporary Access"
    }
  }
} as const;

export function getMessages(locale: Locale = "tr") {
  return MESSAGES[locale] ?? MESSAGES.tr;
}
