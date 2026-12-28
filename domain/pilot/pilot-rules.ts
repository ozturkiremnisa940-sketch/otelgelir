import {
  type MonthlyDemoSnapshot,
  type ModuleShowcaseItem,
  type OnboardingRoleCode,
  type PackageTier,
  type PilotBaselineMeasurement,
  type PilotDeltaReport,
  type PresentationScenarioStep,
  type RoleOnboardingGuide,
  type RoiAssumption,
  type RoiInputs,
  type RoiResult
} from "@/domain/pilot/types";

export const PACKAGE_TIERS: readonly PackageTier[] = [
  {
    code: "TEMEL",
    nameTr: "Temel",
    nameEn: "Essential",
    taglineTr: "Tek tesisli butik ve şehir otelleri için çekirdek operasyon",
    taglineEn: "Core operations for single-property boutique and city hotels",
    monthlyPricePerRoomMinor: 18_000, // 180 TL/oda
    minMonthlyMinor: 750_000, // 7.500 TL
    currency: "TRY",
    maxProperties: 1,
    includedModules: ["PMS", "POS", "Yönetim"],
    highlightsTr: [
      "Sürükle-bırak oda takvimi, check-in/out, KBS ve gece denetimi",
      "Dokunmatik POS, mutfak ekranı (KDS) ve çok pencereli dijital folio",
      "Rol-izin matrisi, onay motoru ve zincirleme audit log"
    ],
    highlightsEn: [
      "Drag-and-drop tape chart, check-in/out, KBS and night audit",
      "Touch POS, kitchen display (KDS) and multi-window digital folio",
      "Role-permission matrix, approval engine and hash-chained audit log"
    ]
  },
  {
    code: "PRO",
    nameTr: "Pro",
    nameEn: "Pro",
    taglineTr: "Operasyon + F&B maliyet kontrolü + USALI finans ve kanal yönetimi",
    taglineEn: "Operations + F&B cost control + USALI finance and channel sync",
    monthlyPricePerRoomMinor: 29_000, // 290 TL/oda
    minMonthlyMinor: 1_250_000, // 12.500 TL
    currency: "TRY",
    maxProperties: 3,
    includedModules: ["PMS", "POS", "Yönetim", "F&B Maliyet", "Finans & USALI", "Kanallar"],
    highlightsTr: [
      "Temel paketteki tüm modüller",
      "Özyinelemeli reçete, FEFO lot ve teorik-fiili sapma alarmı",
      "Çift taraflı muhasebe, USALI kâr-zarar, e-Fatura/e-Defter ve Channel Manager"
    ],
    highlightsEn: [
      "Everything in Essential",
      "Recursive recipes, FEFO lots and theoretical-vs-actual variance alerts",
      "Double-entry ledger, USALI P&L, e-Invoice/e-Ledger and Channel Manager"
    ]
  },
  {
    code: "KURUMSAL",
    nameTr: "Kurumsal",
    nameEn: "Enterprise",
    taglineTr: "Çoklu tesis, dinamik fiyatlama (RMS) ve enerji kayıp/kaçak radarı",
    taglineEn: "Multi-property, dynamic pricing (RMS) and energy leak detection",
    monthlyPricePerRoomMinor: 42_000, // 420 TL/oda
    minMonthlyMinor: 2_100_000, // 21.000 TL
    currency: "TRY",
    maxProperties: null,
    includedModules: [
      "PMS",
      "POS",
      "Yönetim",
      "F&B Maliyet",
      "Finans & USALI",
      "Kanallar",
      "RMS",
      "Enerji",
      "Yönetim Dashboard"
    ],
    highlightsTr: [
      "Pro paketteki tüm modüller + sınırsız tesis",
      "Açıklanabilir RMS ('Neden bu fiyat?') ve A/B fiyat deneyleri",
      "IoT sayaç ağacı, gece su/elektrik anomali tespiti ve Net Kâr Köprüsü"
    ],
    highlightsEn: [
      "Everything in Pro + unlimited properties",
      "Explainable RMS ('Why this price?') and A/B pricing experiments",
      "IoT sub-meter tree, night water/power anomaly detection and Net Profit Bridge"
    ]
  }
];

export const NINE_MODULES_SHOWCASE: readonly ModuleShowcaseItem[] = [
  {
    id: "pms",
    order: 1,
    nameTr: "1. PMS & Ön Büro",
    nameEn: "1. PMS & Front Desk",
    accentHex: "#2563EB",
    summaryTr: "Oda envanteri, çakışmasız rezervasyon, KBS ve idempotent gece denetimi.",
    summaryEn: "Room inventory, conflict-free reservations, KBS and idempotent night audit.",
    heroComponentTr: "Sürükle-bırak oda takvimi (Tape Chart)",
    heroComponentEn: "Drag-and-drop room calendar (Tape Chart)",
    route: "/pms",
    screenshotCaptionTr: "60 odalı tesis için canlı oda takvimi ve anlık doluluk şeridi",
    screenshotCaptionEn: "Live tape chart and instant occupancy strip for a 60-room hotel"
  },
  {
    id: "rms",
    order: 2,
    nameTr: "2. RMS Gelir Yönetimi",
    nameEn: "2. RMS Revenue Management",
    accentHex: "#EC4899",
    summaryTr: "Pickup, rakip fiyatı ve net taban fiyatla açıklanabilir dinamik fiyat önerileri.",
    summaryEn: "Explainable dynamic pricing with pickup velocity, comps and net floor.",
    heroComponentTr: "Fiyat ısı takvimi + 'Neden bu fiyat?' yan paneli",
    heroComponentEn: "Rate heatmap + 'Why this price?' side panel",
    route: "/rms",
    screenshotCaptionTr: "90 günlük fiyat ısı haritası ve tek tıkla fiyat onayı",
    screenshotCaptionEn: "90-day rate heatmap with one-click price approval"
  },
  {
    id: "channels",
    order: 3,
    nameTr: "3. Kanallar & Web Rezervasyon",
    nameEn: "3. Channels & Web Booking",
    accentHex: "#2563EB",
    summaryTr: "OTA envanter/fiyat senkronu, DLQ kurtarma ve komisyonsuz web motoru.",
    summaryEn: "OTA inventory/rate sync, DLQ recovery and commission-free web engine.",
    heroComponentTr: "Kanal sağlık kartları + senkron akışı",
    heroComponentEn: "Channel health cards + sync stream",
    route: "/channels",
    screenshotCaptionTr: "Kanal bazlı net gelir ve otomatik mutabakat ekranı",
    screenshotCaptionEn: "Net revenue per channel and automated reconciliation view"
  },
  {
    id: "pos",
    order: 4,
    nameTr: "4. POS & Dijital Folio",
    nameEn: "4. POS & Digital Folio",
    accentHex: "#F97316",
    summaryTr: "Dokunmatik satış, mutfak ekranı, odaya yazma ve değişmez folio defteri.",
    summaryEn: "Touch POS, kitchen display, room charge and immutable folio ledger.",
    heroComponentTr: "Dokunmatik satış ızgarası + canlı adisyon",
    heroComponentEn: "Touch sale grid + live check",
    route: "/pos",
    screenshotCaptionTr: "Restoran satışı tek dokunuşla oda foliosuna ve stoğa işlenir",
    screenshotCaptionEn: "Restaurant sale posts to room folio and stock in one tap"
  },
  {
    id: "fb",
    order: 5,
    nameTr: "5. F&B Maliyet Kontrol",
    nameEn: "5. F&B Cost Control",
    accentHex: "#F97316",
    summaryTr: "Reçete açılımı, FEFO lot takibi, 3'lü eşleşme ve teorik-fiili sapma.",
    summaryEn: "Recipe explosion, FEFO lots, 3-way match and theoretical-actual variance.",
    heroComponentTr: "Teorik-fiili sapma şelalesi",
    heroComponentEn: "Theoretical vs actual variance waterfall",
    route: "/fb-cost",
    screenshotCaptionTr: "Kör sayım sonrası eksik gramajda anında sapma alarmı",
    screenshotCaptionEn: "Instant variance alert on missing weight after blind count"
  },
  {
    id: "finance",
    order: 6,
    nameTr: "6. Finans, USALI & Mevzuat",
    nameEn: "6. Finance, USALI & Compliance",
    accentHex: "#1E3A8A",
    summaryTr: "Çift taraflı yevmiye, USALI departman kârı, e-Fatura/e-Defter ve KVKK.",
    summaryEn: "Double-entry ledger, USALI P&L, e-Invoice/e-Ledger and KVKK.",
    heroComponentTr: "Kâr-zarar ağacı + mutabakat ekranı",
    heroComponentEn: "P&L tree + reconciliation workspace",
    route: "/finance",
    screenshotCaptionTr: "Mizan satırından kaynak adisyon veya faturaya tek tıkla drill-down",
    screenshotCaptionEn: "One-click drill-down from trial balance to source check or invoice"
  },
  {
    id: "energy",
    order: 7,
    nameTr: "7. Enerji & Kayıp/Kaçak",
    nameEn: "7. Energy & Leak Detection",
    accentHex: "#F97316",
    summaryTr: "Doluluk normalizasyonlu baz çizgi, gece su/elektrik kaçağı ve kat kapatma.",
    summaryEn: "Occupancy-normalized baseline, night water/power leak and floor shutdown.",
    heroComponentTr: "Kat/bölge ısı haritası + baz çizgi grafiği",
    heroComponentEn: "Floor/zone heatmap + baseline chart",
    route: "/energy",
    screenshotCaptionTr: "Gece 03:00 su sıçramasında otomatik saha doğrulama görevi",
    screenshotCaptionEn: "Automated field verification task on 03:00 AM water spike"
  },
  {
    id: "dashboard",
    order: 8,
    nameTr: "8. Yönetim Dashboard",
    nameEn: "8. Executive Dashboard",
    accentHex: "#EC4899",
    summaryTr: "Cirodan net kâra köprü, kaçak radarı ve çoklu tesis döviz konsolidasyonu.",
    summaryEn: "Revenue-to-net-profit bridge, leak radar and multi-property FX rollup.",
    heroComponentTr: "Ciro → Net Kâr köprüsü şelalesi",
    heroComponentEn: "Revenue → Net Profit waterfall bridge",
    route: "/dashboard",
    screenshotCaptionTr: "'Ciro yüksek, peki kâr nerede?' sorusunun 3 saniyede cevabı",
    screenshotCaptionEn: "Answer to 'Revenue is high, where is the profit?' in 3 seconds"
  },
  {
    id: "admin",
    order: 9,
    nameTr: "9. Yönetim & Güvenlik",
    nameEn: "9. Admin & Security",
    accentHex: "#BE185D",
    summaryTr: "Çok kiracılı RLS izolasyonu, rol-izin matrisi, onay motoru ve yedekleme.",
    summaryEn: "Multi-tenant RLS isolation, RBAC matrix, approval engine and backup.",
    heroComponentTr: "Rol-izin matrisi + audit zaman çizelgesi",
    heroComponentEn: "Role-permission matrix + audit timeline",
    route: "/admin",
    screenshotCaptionTr: "Başka otelin kullanıcısı tek satır veriyi dahi göremez",
    screenshotCaptionEn: "Users from another hotel cannot see a single row of data"
  }
];

export const SEVEN_MINUTE_SCENARIO: readonly PresentationScenarioStep[] = [
  {
    step: 1,
    minuteMark: "00:00 - 01:00",
    titleTr: "Genel müdür ekranı: 'Ciro yüksek, peki kâr nerede?'",
    titleEn: "GM screen: 'Revenue is high, where is the profit?'",
    narrativeTr:
      "Yönetim Dashboard'da cirodan net kâra köprüsü açılır; F&B fire ve enerji kaçağının kârı nasıl erittiği gösterilir.",
    narrativeEn:
      "Open the Executive Dashboard Revenue-to-Net-Profit bridge to expose how F&B waste and energy leaks erode profit.",
    moduleRoute: "/dashboard",
    verificationKey: "NET_PROFIT_BRIDGE"
  },
  {
    step: 2,
    minuteMark: "01:00 - 01:50",
    titleTr: "Telefondan yeni rezervasyon, takvimde anında görünür",
    titleEn: "Mobile booking appears instantly on the tape chart",
    narrativeTr:
      "Web rezervasyon motorundan mobil rezervasyon oluşturulur; PMS oda takviminde anında kilitlenir.",
    narrativeEn:
      "Create a booking on the mobile web engine; it immediately locks inventory on the PMS tape chart.",
    moduleRoute: "/pms",
    verificationKey: "MOBILE_TO_TAPECHART"
  },
  {
    step: 3,
    minuteMark: "01:50 - 02:45",
    titleTr: "Doluluk artar, RMS öneri verir, 'neden?' açılır, onaylanır",
    titleEn: "Occupancy rises, RMS recommends rate, 'why?' opens and approves",
    narrativeTr:
      "Artan pickup ile RMS zam önerir; 'Neden bu fiyat?' yan panelinde etki katsayıları incelenir ve tek tıkla onaylanır.",
    narrativeEn:
      "Higher pickup triggers an RMS increase; inspect drivers in 'Why this price?' side panel and approve.",
    moduleRoute: "/rms",
    verificationKey: "RMS_EXPLAIN_APPROVE"
  },
  {
    step: 4,
    minuteMark: "02:45 - 03:45",
    titleTr: "Restoranda satış odaya yazılır; stok ve folio aynı anda değişir",
    titleEn: "Restaurant sale charges room; stock and folio update together",
    narrativeTr:
      "POS'ta antrikot satışı 204 numaralı odaya yazılır; dijital folio borçlanır ve F&B deposundan reçete gramajı düşer.",
    narrativeEn:
      "POS posts a steak check to room 204; digital folio debits and F&B stock deducts recipe grams atomically.",
    moduleRoute: "/pos",
    verificationKey: "POS_FOLIO_FB_ATOMIC"
  },
  {
    step: 5,
    minuteMark: "03:45 - 04:40",
    titleTr: "Sayımda eksik et: sapma alarmı",
    titleEn: "Missing meat on count: variance alarm",
    narrativeTr:
      "Kör sayımda eksik antrikot girilir; teorik-fiili sapma eşiği aşılır ve otomatik inceleme görevi açılır.",
    narrativeEn:
      "Blind count records missing beef; theoretical-actual variance breaches threshold and opens an audit task.",
    moduleRoute: "/fb-cost",
    verificationKey: "FB_VARIANCE_ALARM"
  },
  {
    step: 6,
    minuteMark: "04:40 - 05:30",
    titleTr: "Gece su tüketimi artar: doğrulama görevi",
    titleEn: "Night water spike: verification task",
    narrativeTr:
      "03:00 saatinde baz çizgi üstü su tüketimi tespit edilir; teknik servise fotoğraflı saha doğrulama görevi atanır.",
    narrativeEn:
      "03:00 AM water spike above baseline triggers a photo-verified field task for maintenance.",
    moduleRoute: "/energy",
    verificationKey: "ENERGY_LEAK_TASK"
  },
  {
    step: 7,
    minuteMark: "05:30 - 06:20",
    titleTr: "Net kâr köprüsünde hepsinin etkisi",
    titleEn: "Combined impact on the Net Profit Bridge",
    narrativeTr:
      "Dashboard'a dönülür: RMS ek geliri (+), F&B sapma ve enerji kaçağı (-) olarak canlı köprüde güncellenir.",
    narrativeEn:
      "Return to Dashboard: RMS uplift (+), F&B variance and energy leak (-) update live on the profit bridge.",
    moduleRoute: "/dashboard",
    verificationKey: "BRIDGE_LIVE_UPDATE"
  },
  {
    step: 8,
    minuteMark: "06:20 - 07:00",
    titleTr: "Başka otelin kullanıcısı bu verileri göremez",
    titleEn: "Users from another hotel cannot see this data",
    narrativeTr:
      "Kiracı B kullanıcısı ile giriş yapılır veya API çağrısı denenir; RLS ve sunucu yetki kontrolü erişimi reddeder.",
    narrativeEn:
      "Switch to Tenant B user; PostgreSQL FORCE RLS and server-side RBAC block all cross-tenant access.",
    moduleRoute: "/security",
    verificationKey: "TENANT_ISOLATION_PROOF"
  }
];

export const ROLE_ONBOARDING_GUIDES: readonly RoleOnboardingGuide[] = [
  {
    roleCode: "PROPERTY_MANAGER",
    roleNameTr: "Otel Müdürü",
    roleNameEn: "Property Manager",
    quickStartMinutes: 6,
    steps: [
      {
        stepNumber: 1,
        titleTr: "Net Kâr Köprüsünü İncele",
        titleEn: "Inspect Net Profit Bridge",
        descriptionTr:
          "Sabah açılışında bugünkü ciro, GOP ve kaçak radarı uyarılarını tek ekranda görün.",
        descriptionEn:
          "Review daily revenue, GOP and leak radar alerts in one view at morning standup.",
        targetRoute: "/dashboard"
      },
      {
        stepNumber: 2,
        titleTr: "Bekleyen Onayları Karara Bağla",
        titleEn: "Resolve Pending Approvals",
        descriptionTr:
          "Fiyat değişikliği, iade ve stok sapma onaylarını 2 tıkla onaylayın veya reddedin.",
        descriptionEn:
          "Approve or reject rate overrides, refunds and variance requests in 2 clicks.",
        targetRoute: "/admin"
      },
      {
        stepNumber: 3,
        titleTr: "RMS Fiyat Önerilerini Onayla",
        titleEn: "Approve RMS Rate Proposals",
        descriptionTr: "'Neden bu fiyat?' panelinden gerekçeyi kontrol edip kanallara yayınlayın.",
        descriptionEn: "Verify drivers in 'Why this price?' and publish rates to channels.",
        targetRoute: "/rms"
      }
    ],
    checklistTr: [
      "Günlük kaçak radarı bildirimlerini kontrol et",
      "Süresi dolmak üzere olan onay taleplerini sonuçlandır",
      "Haftalık USALI GOP ve bütçe sapmasını incele"
    ],
    checklistEn: [
      "Check daily leak radar notifications",
      "Clear expiring approval requests",
      "Review weekly USALI GOP and budget variance"
    ]
  },
  {
    roleCode: "FRONT_DESK",
    roleNameTr: "Ön Büro Görevlisi",
    roleNameEn: "Front Desk Agent",
    quickStartMinutes: 4,
    steps: [
      {
        stepNumber: 1,
        titleTr: "Geliş/Gidiş ve Oda Takvimi",
        titleEn: "Arrivals/Departures & Tape Chart",
        descriptionTr:
          "Bugün gelecek misafirleri filtreleyin, oda atamasını sürükle-bırak veya klavyeyle yapın.",
        descriptionEn: "Filter today's arrivals and assign rooms via drag-and-drop or keyboard.",
        targetRoute: "/pms"
      },
      {
        stepNumber: 2,
        titleTr: "Check-in ve KBS Bildirimi",
        titleEn: "Check-in & KBS Submission",
        descriptionTr: "Kimlik doğrulama sonrası KBS paketini tek tuşla hazırlayın.",
        descriptionEn: "Prepare masked ID verification and KBS submission in one click.",
        targetRoute: "/front-desk"
      },
      {
        stepNumber: 3,
        titleTr: "Gece Denetimi ve Folio Kontrolü",
        titleEn: "Night Audit & Folio Check",
        descriptionTr: "Açık folyo bakiyelerini kapatıp idempotent gece denetimini çalıştırın.",
        descriptionEn: "Settle open folio balances and run idempotent night audit.",
        targetRoute: "/front-desk"
      }
    ],
    checklistTr: [
      "Check-in öncesi oda temizlik durumunu doğrula",
      "Tüm konaklayanlar için KBS durumunu 'Gönderildi' yap",
      "Vardiya sonunda kasa ve açık folio dengesini kontrol et"
    ],
    checklistEn: [
      "Verify room clean status before check-in",
      "Ensure KBS status is 'Submitted' for all in-house guests",
      "Reconcile cash drawer and open folios at shift end"
    ]
  },
  {
    roleCode: "POS_CASHIER",
    roleNameTr: "POS Kasiyeri / F&B",
    roleNameEn: "POS Cashier / F&B",
    quickStartMinutes: 3,
    steps: [
      {
        stepNumber: 1,
        titleTr: "Vardiya Aç ve Masa Seç",
        titleEn: "Open Shift & Select Table",
        descriptionTr: "Dokunmatik ızgaradan ürünleri ekleyin, gerekirse seçenek/modifier seçin.",
        descriptionEn: "Add items from touch grid and select modifiers if needed.",
        targetRoute: "/pos"
      },
      {
        stepNumber: 2,
        titleTr: "Odaya Yaz veya Tahsil Et",
        titleEn: "Charge to Room or Settle",
        descriptionTr: "Aktif konaklayan misafiri oda numarasıyla doğrulayıp foliosuna aktarın.",
        descriptionEn: "Verify active in-house guest by room number and post to folio.",
        targetRoute: "/pos"
      },
      {
        stepNumber: 3,
        titleTr: "Kör Sayım ve Sapma Takibi",
        titleEn: "Blind Count & Variance Tracking",
        descriptionTr:
          "Depo sayımını sistem miktarını görmeden girin; farklar otomatik raporlanır.",
        descriptionEn: "Enter physical count without seeing system stock; variances auto-report.",
        targetRoute: "/fb-cost"
      }
    ],
    checklistTr: [
      "İndirimlerde zorunlu gerekçe seç",
      "Mutfak ekranı (KDS) hazır siparişlerini kapat",
      "Vardiya sonunda kasa sayımını gir"
    ],
    checklistEn: [
      "Provide mandatory reason on discounts",
      "Complete ready orders on KDS",
      "Submit shift cash count at closing"
    ]
  },
  {
    roleCode: "HOUSEKEEPING",
    roleNameTr: "Kat Hizmetleri",
    roleNameEn: "Housekeeping",
    quickStartMinutes: 2,
    steps: [
      {
        stepNumber: 1,
        titleTr: "Mobil Görev Listesi",
        titleEn: "Mobile Task Board",
        descriptionTr:
          "Öncelikli çıkış (checkout) odalarını üstte görün ve tek dokunuşla 'Temiz' işaretleyin.",
        descriptionEn: "See priority checkout rooms at top and mark 'Clean' in one tap.",
        targetRoute: "/front-desk"
      },
      {
        stepNumber: 2,
        titleTr: "Teknik Arıza veya Kayıp Eşya Bildir",
        titleEn: "Report Maintenance or Lost & Found",
        descriptionTr: "Odadaki arızayı doğrudan teknik servise iş emri olarak iletin.",
        descriptionEn: "Dispatch room issues directly as maintenance work orders.",
        targetRoute: "/front-desk"
      }
    ],
    checklistTr: [
      "VIP ve erken giriş odalarını önce tamamla",
      "Arıza durumunda odayı bakım (OOO) talebine al"
    ],
    checklistEn: [
      "Prioritize VIP and early check-in rooms",
      "Flag maintenance issues for OOO review"
    ]
  },
  {
    roleCode: "ACCOUNTANT",
    roleNameTr: "Muhasebe & Finans",
    roleNameEn: "Accountant & Finance",
    quickStartMinutes: 5,
    steps: [
      {
        stepNumber: 1,
        titleTr: "Mizan ve Kaynak Fişe İn",
        titleEn: "Trial Balance & Drill-Down",
        descriptionTr: "Otomatik oluşan yevmiye fişlerinden kaynak POS/Folio belgesine inin.",
        descriptionEn: "Drill down from auto-posted journal entries to source POS/Folio docs.",
        targetRoute: "/finance"
      },
      {
        stepNumber: 2,
        titleTr: "USALI ve Dönem Kilidi",
        titleEn: "USALI & Period Lock",
        descriptionTr: "Ay sonu kapanışında banka mutabakatını tamamlayıp dönemi kilitleyin.",
        descriptionEn: "Complete bank reconciliation and lock the accounting period at month-end.",
        targetRoute: "/finance"
      }
    ],
    checklistTr: [
      "Kapanmamış dönem uyarısı varsa mutabakatı tamamla",
      "e-Fatura kuyruğunda hatalı kayıt olmadığını doğrula"
    ],
    checklistEn: [
      "Resolve reconciliation if open period warning appears",
      "Verify zero failed items in e-Invoice queue"
    ]
  },
  {
    roleCode: "TENANT_ADMIN",
    roleNameTr: "Sistem / İşletme Yöneticisi",
    roleNameEn: "Tenant Admin",
    quickStartMinutes: 5,
    steps: [
      {
        stepNumber: 1,
        titleTr: "Tesis ve Rol Kurulumu",
        titleEn: "Property & Role Setup",
        descriptionTr: "Yeni tesisi 5 adımlı sihirbazla veya mevcut şablondan kopyalayarak kurun.",
        descriptionEn: "Set up new properties via 5-step wizard or template clone.",
        targetRoute: "/admin"
      },
      {
        stepNumber: 2,
        titleTr: "Güvenlik ve Yedekleme Tatbikatı",
        titleEn: "Security & Restore Drill",
        descriptionTr:
          "MFA zorunluluğunu, anahtar döndürmeyi ve RPO/RTO tatbikat raporunu doğrulayın.",
        descriptionEn: "Verify MFA enforcement, key rotation and RPO/RTO drill reports.",
        targetRoute: "/security"
      }
    ],
    checklistTr: [
      "Yönetici rollerinde TOTP MFA aktifliğini doğrula",
      "Aylık yedekten geri dönüş tatbikatını çalıştır"
    ],
    checklistEn: [
      "Confirm TOTP MFA is active for manager roles",
      "Run monthly backup restore drill"
    ]
  }
];

export const DEFAULT_ROI_ASSUMPTIONS: readonly RoiAssumption[] = [
  {
    key: "rms_revpar_uplift",
    labelTr: "RMS dinamik fiyatlama ile RevPAR artışı",
    labelEn: "RevPAR uplift from RMS dynamic pricing",
    valueText: "+6% (Pro/Kurumsal: Kurumsal'da tam RMS, Pro'da kanal optimizasyonu +2%)"
  },
  {
    key: "fb_waste_reduction",
    labelTr: "F&B reçete + kör sayım ile fire azalması",
    labelEn: "F&B waste reduction via recipes + blind counts",
    valueText: "Fire oranında %35 görece iyileşme (örn. %8 → %5,2)"
  },
  {
    key: "energy_leak_saving",
    labelTr: "Enerji anomali + boş kat kapatma tasarrufu",
    labelEn: "Energy leak detection + empty floor shutdown saving",
    valueText: "%12 (yalnızca Kurumsal pakette)"
  },
  {
    key: "closing_labor_saving",
    labelTr: "Otomatik kapanış ve mutabakat zaman kazancı",
    labelEn: "Automated month-end close & reconciliation time saved",
    valueText: "Kapanış süresinde %60 azalma × 350 TL/saat maliyet"
  }
];

/**
 * Yatırım getirisi (ROI) hesaplayıcısı.
 * Tüm parasal değerler kuruş (minor unit) tamsayıdır; float para aritmetiği kullanılmaz.
 */
export function calculateRoi(inputs: RoiInputs): RoiResult {
  if (!Number.isInteger(inputs.roomCount) || inputs.roomCount <= 0) {
    throw new Error("Oda sayısı pozitif tamsayı olmalıdır.");
  }
  if (inputs.currentOccupancyPct < 0 || inputs.currentOccupancyPct > 100) {
    throw new Error("Doluluk oranı 0-100 arasında olmalıdır.");
  }

  const pkg = PACKAGE_TIERS.find((p) => p.code === inputs.selectedPackage) ?? PACKAGE_TIERS[1]!;
  const rawLicense = inputs.roomCount * pkg.monthlyPricePerRoomMinor;
  const monthlySoftwareCostMinor = Math.max(rawLicense, pkg.minMonthlyMinor);

  // Aylık oda cirosu = odaSayısı * 30 * (doluluk / 100) * ADR
  const monthlyRoomRevenueMinor = Math.round(
    (inputs.roomCount * 30 * inputs.currentOccupancyPct * inputs.currentAdrMinor) / 100
  );

  // RMS yalnızca KURUMSAL pakette %6, PRO'da kanal fiyat uyumu ile %2, TEMEL'de %0
  const revparUpliftBps =
    inputs.selectedPackage === "KURUMSAL" ? 600 : inputs.selectedPackage === "PRO" ? 200 : 0;
  const monthlyRmsRevParGainMinor = Math.round(
    (monthlyRoomRevenueMinor * revparUpliftBps) / 10_000
  );

  // F&B fire tasarrufu: PRO ve KURUMSAL'da mevcut firenin %35'i kurtarılır
  const hasFb = inputs.selectedPackage === "PRO" || inputs.selectedPackage === "KURUMSAL";
  const monthlyFbWasteSavingMinor = hasFb
    ? Math.round((inputs.monthlyFbRevenueMinor * inputs.currentFoodWastePct * 35) / 10_000)
    : 0;

  // Enerji tasarrufu: KURUMSAL'da %12
  const monthlyEnergySavingMinor =
    inputs.selectedPackage === "KURUMSAL"
      ? Math.round((inputs.monthlyEnergyCostMinor * 12) / 100)
      : 0;

  // İşgücü / kapanış süresi tasarrufu: %60 saat kazancı × 35.000 kuruş/saat (350 TL)
  const savedHours = Math.round((inputs.monthlyClosingHours * 60) / 100);
  const monthlyLaborSavingMinor = savedHours * 35_000;

  const totalMonthlyBenefitMinor =
    monthlyRmsRevParGainMinor +
    monthlyFbWasteSavingMinor +
    monthlyEnergySavingMinor +
    monthlyLaborSavingMinor;

  const netMonthlyGainMinor = totalMonthlyBenefitMinor - monthlySoftwareCostMinor;
  const annualNetGainMinor = netMonthlyGainMinor * 12;

  const paybackDays =
    totalMonthlyBenefitMinor > 0
      ? Math.max(1, Math.round((monthlySoftwareCostMinor * 30) / totalMonthlyBenefitMinor))
      : 999;

  const roiPercent =
    monthlySoftwareCostMinor > 0
      ? Math.round((netMonthlyGainMinor * 100) / monthlySoftwareCostMinor)
      : 0;

  return {
    currency: "TRY",
    monthlySoftwareCostMinor,
    monthlyRmsRevParGainMinor,
    monthlyFbWasteSavingMinor,
    monthlyEnergySavingMinor,
    monthlyLaborSavingMinor,
    totalMonthlyBenefitMinor,
    netMonthlyGainMinor,
    annualNetGainMinor,
    paybackDays,
    roiPercent,
    assumptions: DEFAULT_ROI_ASSUMPTIONS
  };
}

/**
 * Pilot öncesi başlangıç ölçümü ile güncel/hedef ölçümü karşılaştırır.
 */
export function comparePilotMeasurement(
  baseline: PilotBaselineMeasurement,
  current: PilotBaselineMeasurement
): PilotDeltaReport {
  return {
    fbWasteChangeBps: current.fbWasteRateBps - baseline.fbWasteRateBps,
    energyPerRoomChangeMinor:
      current.energyCostPerOccupiedRoomMinor - baseline.energyCostPerOccupiedRoomMinor,
    adrChangeMinor: current.adrMinor - baseline.adrMinor,
    revparChangeMinor: current.revparMinor - baseline.revparMinor,
    closeDurationSavedMinutes:
      baseline.monthCloseDurationMinutes - current.monthCloseDurationMinutes,
    parallelRunReadyForCutover: current.parallelRunMatchRateBps >= 9950 && current.rollbackPlanReady
  };
}

/**
 * 12 aylık gerçekçi mevsimsel demo verisi üretir (60 odalı Antalya/İstanbul karma otel profili).
 */
export function generateTwelveMonthDemoSeries(
  baseYear: number,
  roomCount = 60
): readonly MonthlyDemoSnapshot[] {
  // Mevsimsel doluluk (%) ve ADR çarpanı (baz ADR = 320.000 kuruş = 3.200 TL)
  const seasonalProfile: readonly { occ: number; adrFactorPct: number }[] = [
    { occ: 52, adrFactorPct: 82 }, // Oca
    { occ: 56, adrFactorPct: 84 }, // Şub
    { occ: 64, adrFactorPct: 92 }, // Mar
    { occ: 74, adrFactorPct: 102 }, // Nis
    { occ: 82, adrFactorPct: 112 }, // May
    { occ: 89, adrFactorPct: 128 }, // Haz
    { occ: 94, adrFactorPct: 142 }, // Tem
    { occ: 95, adrFactorPct: 148 }, // Ağu
    { occ: 86, adrFactorPct: 122 }, // Eyl
    { occ: 76, adrFactorPct: 105 }, // Eki
    { occ: 61, adrFactorPct: 88 }, // Kas
    { occ: 58, adrFactorPct: 95 } // Ara
  ];

  const baseAdrMinor = 320_000;
  return seasonalProfile.map((p, idx) => {
    const monthNum = String(idx + 1).padStart(2, "0");
    const adrMinor = Math.round((baseAdrMinor * p.adrFactorPct) / 100);
    const revparMinor = Math.round((adrMinor * p.occ) / 100);
    const soldRoomNights = Math.round((roomCount * 30 * p.occ) / 100);
    const roomRevenueMinor = soldRoomNights * adrMinor;
    const fbRevenueMinor = Math.round((roomRevenueMinor * 28) / 100);
    const fbCostPct = p.occ > 85 ? 29 : 31;
    const energyCostMinor = 11_500_000 + soldRoomNights * 11_000;
    const totalRevenueMinor = roomRevenueMinor + fbRevenueMinor;
    const estimatedOperatingCostMinor =
      Math.round((fbRevenueMinor * fbCostPct) / 100) +
      energyCostMinor +
      Math.round((totalRevenueMinor * 38) / 100);
    const netProfitMinor = totalRevenueMinor - estimatedOperatingCostMinor;

    return {
      month: `${baseYear}-${monthNum}`,
      occupancyPct: p.occ,
      adrMinor,
      revparMinor,
      roomRevenueMinor,
      fbRevenueMinor,
      fbCostPct,
      energyCostMinor,
      netProfitMinor
    };
  });
}

export function getRoleGuide(roleCode: OnboardingRoleCode): RoleOnboardingGuide {
  return ROLE_ONBOARDING_GUIDES.find((g) => g.roleCode === roleCode) ?? ROLE_ONBOARDING_GUIDES[0]!;
}
