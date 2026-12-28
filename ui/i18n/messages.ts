export type Locale = "tr" | "en";

export const MESSAGES = {
  tr: {
    appTitle: "Otel Yönetim Platformu",
    skipToContent: "Ana içeriğe atla",
    states: {
      loading: "Yükleniyor...",
      empty: "Gösterilecek kayıt bulunamadı.",
      errorTitle: "Bir hata oluştu",
      retry: "Tekrar Dene",
      unauthorizedTitle: "Yetkisiz Erişim",
      unauthorizedDesc: "Bu ekranı görüntülemek için gerekli yetkiye sahip değilsiniz."
    },
    shell: {
      collapseSidebar: "Menüyü daralt",
      expandSidebar: "Menüyü genişlet",
      propertySwitcher: "Tesis Seçimi",
      businessDate: "İş Günü",
      commandPaletteButton: "Ara (Ctrl+K)",
      themeLight: "Açık Tema",
      themeDark: "Koyu Tema",
      languageToggle: "TR / EN",
      nav: {
        home: "Ana Sayfa",
        pms: "PMS & Ön Büro",
        pos: "POS & Folio",
        fb: "F&B Maliyet",
        finance: "Finans & USALI",
        rms: "RMS Gelir",
        channels: "Kanallar",
        energy: "Enerji",
        dashboard: "Yönetim Dashboard",
        security: "Güvenlik & Yedekleme",
        pilot: "Pilot & Demo",
        landing: "Tanıtım & Paketler",
        admin: "Yönetim",
        uiKit: "UI Kit Vitrini"
      }
    },
    commandPalette: {
      title: "Hızlı Arama ve Komut Paleti",
      placeholder: "Misafir, oda, rezervasyon veya sayfa ara...",
      noResults: "Eşleşen sonuç bulunamadı.",
      close: "Kapat",
      groups: {
        page: "Sayfalar",
        guest: "Misafirler",
        room: "Odalar",
        reservation: "Rezervasyonlar"
      }
    },
    components: {
      formula: "Formül",
      filterSearchPlaceholder: "Tabloda ara...",
      savedViews: "Kayıtlı Görünümler",
      exportCsv: "Dışa Aktar",
      clearFilters: "Temizle",
      previous: "Önceki",
      next: "Sonraki",
      pageInfo: "Sayfa",
      closePanel: "Paneli Kapat",
      confirmCancel: "Vazgeç",
      confirmProceed: "Onayla",
      reasonLabel: "İşlem Gerekçesi (Denetim izine kaydedilir)",
      reasonPlaceholder: "En az 10 karakterlik açıklama yazın...",
      reasonRequired: "Devam etmek için en az 10 karakterlik gerekçe girmelisiniz.",
      todayAttention: "Bugün ilgilenmen gerekenler"
    },
    roles: {
      FRONT_DESK: "Resepsiyon",
      POS_CASHIER: "Mutfak & POS",
      ACCOUNTANT: "Muhasebe",
      PROPERTY_MANAGER: "Yönetici"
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
      grantButton: "Geçici Erişim Başlat",
      tenantsTab: "Kiracılar & Paketler",
      supportTab: "Destek Erişimi",
      createTenant: "Yeni Kiracı Aç",
      tenantName: "Kiracı Adı",
      tenantSlug: "Kiracı Slug",
      plan: "Paket",
      modules: "Aktif Modüller",
      usage: "Kullanım Özeti"
    },
    admin: {
      title: "Modül 9: Yönetim & Altyapı",
      subtitle:
        "Kullanıcılar, rol-izin matrisi, onay motoru, bildirimler, denetim izi ve tesis kurulumu.",
      tabs: {
        users: "Kullanıcılar",
        matrix: "Rol-İzin Matrisi",
        approvals: "Onay Motoru",
        notifications: "Bildirimler",
        audit: "Audit Log",
        wizard: "Tesis Kurulumu & CSV"
      },
      kpis: {
        activeUsers: "Aktif Kullanıcı",
        pendingApprovals: "Bekleyen Onay",
        unreadNotifications: "Okunmamış Bildirim",
        setupReadiness: "Kurulum Hazırlığı"
      },
      inviteUser: "Kullanıcı Davet Et",
      deactivate: "Pasifleştir",
      assignRole: "Tesis & Rol Ata",
      approve: "Onayla",
      reject: "Reddet",
      apply: "Uygula",
      selfApprovalBlocked: "Kendi talebinizi onaylayamazsınız",
      markRead: "Okundu İşaretle",
      compareBeforeAfter: "Önce / Sonra Karşılaştır",
      cloneTemplate: "Tesisten Şablon Kopyala",
      csvImportTitle: "CSV ile Toplu İçe Aktarım",
      validateCsv: "Önizle & Doğrula",
      commitCsv: "İçe Aktar"
    },
    pms: {
      title: "Modül 1A: PMS Oda Envanteri & Rezervasyon",
      subtitle:
        "Sürükle-bırak oda takvimi, tarih bazlı envanter, 3 adımda rezervasyon ve misafir profilleri.",
      newReservation: "Yeni Rezervasyon",
      tabs: {
        tapeChart: "Oda Takvimi (Tape Chart)",
        lists: "Geliş / Gidiş / İçeride",
        inventory: "Günlük Envanter",
        guests: "Misafir & Grup"
      },
      kpis: {
        arrivals: "Bugün Geliş",
        departures: "Bugün Gidiş",
        inHouse: "İçerideki Odalar",
        availableToSell: "Satılabilir Kalan"
      },
      wizard: {
        title: "3 Adımda Yeni Rezervasyon",
        step1: "1. Tarih & Oda Tipi",
        step2: "2. Misafir & KVKK",
        step3: "3. Fiyat Planı & Onay",
        next: "İleri",
        back: "Geri",
        submit: "Rezervasyonu Oluştur"
      },
      lists: {
        arrivals: "Geliş Listesi",
        departures: "Gidiş Listesi",
        inHouse: "İçerideki Misafirler"
      },
      keyboardHint: "Klavye: Yön tuşları ile taşı/uzat (←/→ gün taşı, +1/-1 gece uzat)"
    },
    frontDesk: {
      title: "Ön Büro & Resepsiyon",
      subtitle: "Check-in, check-out, walk-in, oda değiştirme, KBS ve gece denetimi",
      tabs: {
        overview: "Resepsiyon Özeti",
        housekeeping: "Housekeeping Panosu",
        maintenance: "Teknik Servis",
        lostFound: "Kayıp Eşya",
        kbs: "KBS Bildirimleri",
        nightAudit: "Gece Denetimi"
      },
      actions: {
        checkIn: "Check-in Yap",
        checkOut: "Check-out Yap",
        walkIn: "Walk-in Giriş",
        moveRoom: "Oda Değiştir",
        extendStay: "Konaklama Uzat",
        runNightAudit: "Gece Denetimini Başlat / Devam Et",
        createWorkOrder: "İş Emri Aç",
        recordLostFound: "Kayıp Eşya Ekle",
        retryKbs: "KBS Yeniden Gönder"
      },
      fields: {
        roomNumber: "Oda",
        idType: "Kimlik Tipi",
        idNumber: "Kimlik / Pasaport No (Maskeli)",
        depositMinor: "Depozito (Kuruş)",
        earlyCheckIn: "Erken Giriş (Early Check-in)",
        lateCheckOut: "Geç Çıkış (Late Check-out)",
        folioBalance: "Folio Bakiyesi",
        reason: "Açıklama / Neden",
        additionalNights: "Ek Gece"
      },
      roomStatuses: {
        CLEAN: "Temiz",
        DIRTY: "Kirli",
        INSPECTED: "Denetlendi",
        OOO: "Kapalı (OOO)",
        OOS: "Arızalı (OOS)"
      },
      empty: "Bu görünümde kayıt bulunamadı."
    },
    pos: {
      title: "POS & Dijital Folio",
      subtitle: "Dokunmatik satış ızgarası, canlı adisyon, mutfak ekranı ve çok pencereli folio",
      tabs: {
        terminal: "Dokunmatik Satış",
        kitchen: "Mutfak Ekranı (KDS)",
        folio: "Dijital Folio",
        shift: "Vardiya & Kasa"
      },
      kpis: {
        dailyRevenue: "Günlük POS Cirosu",
        openChecks: "Açık Adisyon",
        kitchenPending: "Mutfak Bekleyen",
        shiftCash: "Kasa Beklenen Nakit"
      },
      actions: {
        addToCheck: "Adisyona Ekle",
        sendToKitchen: "Mutfağa Gönder",
        postRoomCharge: "Odaya Yaz",
        payCash: "Nakit Tahsilat",
        payCard: "Kart (Token) Tahsilat",
        applyDiscount: "İndirim Uygula",
        reverseEntry: "Ters Kayıt (İade/İptal)",
        transferWindow: "Pencereye Aktar",
        openShift: "Vardiya Aç",
        closeShift: "Vardiya Kapat & Sayım",
        syncOffline: "Çevrimdışı Kuyruğu Eşitle"
      },
      empty: "Bu görünümde POS veya folio kaydı bulunamadı."
    },
    fbCost: {
      title: "F&B Maliyet Kontrol",
      subtitle:
        "Reçete maliyeti, değişmez stok defteri, FEFO lot takibi, satın alma, sayım ve sapma analizi",
      tabs: {
        recipes: "Reçete & Maliyet",
        stock: "Stok & FEFO Lot",
        procurement: "Satın Alma & 3'lü Eşleşme",
        count: "Mobil Sayım & Sapma",
        menuMatrix: "Menü Mühendisliği"
      },
      actions: {
        transfer: "Depolar Arası Transfer",
        waste: "Zayi / İkram / Personel",
        receiveGoods: "Mal Kabul (Lot + SKT)",
        blindCount: "Kör Sayım Başlat",
        approveCount: "Sayım Farkını Onayla",
        refresh: "Yenile"
      },
      empty: "Bu görünümde F&B maliyet kaydı bulunamadı."
    },
    finance: {
      title: "Finans, USALI & Mevzuat",
      subtitle: "Çift taraflı yevmiye, USALI GOP ağacı, banka mutabakatı ve Türkiye mevzuat uyumu",
      tabs: {
        trialBalance: "Mizan & Yevmiye",
        usali: "USALI & Eşleme",
        reconciliation: "Mutabakat & Dönem",
        invoices: "Fatura & Yaşlandırma",
        compliance: "Vergi, e-Fatura & KVKK"
      },
      kpis: {
        trialBalance: "Mizan Dengesi",
        gop: "USALI GOP",
        openReceivables: "Açık Cari Bakiye",
        pendingTasks: "Bekleyen Mutabakat / e-Fatura"
      },
      actions: {
        lockPeriod: "Dönemi Kilitle",
        unlockPeriod: "Dönem Kilidini Aç",
        reconcile: "Eşleştir",
        retryEInvoice: "Tekrar Dene",
        exportEDefter: "e-Defter Paketi İndir",
        drillDown: "Kaynak İşleme İn"
      },
      empty: "Bu görünümde finans kaydı bulunamadı."
    },
    energy: {
      title: "Enerji & Kayıp/Kaçak",
      subtitle: "Sayaç ağacı, açıklanabilir baz çizgi, anomali doğrulama ve tasarruf optimizasyonu",
      tabs: {
        overview: "Isı Haritası & Baz Çizgi",
        meters: "Sayaç Ağacı & Veri Girişi",
        anomalies: "Anomali & Doğrulama",
        savings: "Tasarruf & Kat Kapatma"
      },
      kpis: {
        monthlyCost: "Tahmini Enerji Maliyeti",
        openAnomalies: "Açık Anomali Görevi",
        submeterVariance: "Ana-Alt Sayaç Farkı",
        verifiedSavings: "Doğrulanan Tasarruf"
      },
      actions: {
        simulateLeak: "Su Kaçağı Simüle Et",
        simulateHighOcc: "Yüksek Doluluk Simüle Et",
        addReading: "Okuma Ekle",
        importCsv: "CSV İçe Aktar",
        verifyTask: "Görevi Doğrula",
        markLeak: "Gerçek Kaçak",
        markFalseAlarm: "Yanlış Alarm",
        approveClosure: "Kat Kapatmayı Onayla",
        rejectClosure: "Reddet"
      },
      empty: "Bu görünümde enerji kaydı bulunamadı."
    },
    rms: {
      title: "RMS Gelir Yönetimi",
      subtitle:
        "90 günlük ısı takvimi, pickup eğrisi, rakip analizi, kural motoru ve onaylı fiyatlama",
      tabs: {
        calendar: "90 Günlük Takvim & Rakip",
        recommendations: "Fiyat Önerileri & Onay",
        simulator: "Fiyat Simülatörü",
        experiments: "Kurallar & A/B Deneyleri"
      },
      kpis: {
        occupancy: "Ortalama Doluluk",
        adr: "ADR (Ortalama Fiyat)",
        revpar: "RevPAR",
        forecastMape: "Tahmin Hatası (MAPE)"
      },
      actions: {
        approve: "Onayla ve Yayınla",
        bulkApprove: "Seçilileri Toplu Onayla",
        revert: "Geri Al",
        whyPrice: "Neden bu fiyat?",
        simulate: "Simüle Et"
      },
      empty: "Bu görünümde RMS kaydı bulunamadı."
    },
    channels: {
      title: "Kanal Entegrasyonları & Web Rezervasyon",
      subtitle:
        "Tek channel manager bağlantısı, oda/fiyat eşleme, senkron kuyruğu, mutabakat ve doğrudan web rezervasyon motoru",
      tabs: {
        health: "Sağlık & Net Gelir",
        mappings: "Oda & Fiyat Eşleme",
        sync: "Kuyruk, İçe Akış & Mutabakat",
        webBooking: "Web Rezervasyon Motoru"
      },
      kpis: {
        activeChannels: "Aktif Kanal",
        queueAndDlq: "Kuyruk / Hata (DLQ)",
        discrepancies: "Mutabakat Farkı",
        netRevenue: "Komisyon Sonrası Net Gelir"
      },
      actions: {
        runReconciliation: "Mutabakat Çalıştır",
        retryJob: "Elle Yeniden Gönder",
        autoHeal: "Farkları Otomatik Düzelt",
        pushSync: "Dışa Senkron Gönder",
        completeBooking: "Rezervasyonu Tamamla"
      },
      empty: "Bu görünümde kanal kaydı bulunamadı."
    },
    dashboard: {
      title: "Yönetim Dashboard",
      subtitle: "Ciro → Net Kâr köprüsü, USALI uyumu, kaçak radarı ve çoklu tesis özeti",
      tabs: {
        overview: "Tek Bakışta Özet",
        bridge: "Net Kâr Köprüsü",
        leakRadar: "Kaçak Radarı",
        multiProperty: "Çoklu Tesis & Döviz",
        exports: "Dışa Aktarma & E-Posta"
      },
      timeframes: {
        TODAY: "Bugün",
        MTD: "Ay Başından (MTD)",
        YTD: "Yıl Başından (YTD)"
      },
      finality: {
        finalized: "Kesinleşmiş",
        estimated: "Tahmini (Dönem Açık)"
      },
      actions: {
        exportPdf: "PDF İndir / Yazdır",
        exportExcel: "Excel (CSV) İndir",
        triggerEmail: "Zamanlanmış E-Postayı Gönder",
        createSchedule: "E-Posta Planı Ekle"
      },
      empty: "Bu görünümde dashboard verisi bulunamadı."
    },
    security: {
      title: "Güvenlik, Performans ve Güvenilirlik",
      subtitle:
        "STRIDE tehdit modeli, OWASP başlıkları, SLO izleme, PITR restore tatbikatı, KVKK olay müdahalesi ve veri yönetişimi",
      tabs: {
        posture: "STRIDE & OWASP",
        slo: "SLO & Gözlemlenebilirlik",
        backup: "Yedekleme & Tatbikat",
        incidents: "Olay Müdahale & KVKK",
        governance: "Veri Yönetişimi"
      },
      actions: {
        rotateKey: "Anahtarı Döndür",
        runDrill: "Restore Tatbikatı Çalıştır",
        notifyKvkk: "KVKK Bildirimi İşaretle"
      },
      empty: "Bu görünümde güvenlik veya tatbikat kaydı bulunamadı."
    },
    pilot: {
      title: "Pilot Operasyon ve Demo Merkezi",
      subtitle:
        "12 aylık gerçekçi demo verisi, tek tuşla sıfırlama, rol bazlı tur, başlangıç ölçümü, paralel çalışma ve 7 dakikalık sunum",
      tabs: {
        demo: "12 Aylık Demo & Sıfırlama",
        tour: "Rol Turu & Kılavuz",
        baseline: "Pilot Ölçümü & Geri Dönüş",
        scenario: "7 Dakikalık Sunum",
        feedback: "Pilot Geri Bildirimi"
      },
      actions: {
        resetDemo: "Tek Tuşla Demo Verisini Sıfırla",
        submitFeedback: "Geri Bildirim Gönder"
      },
      empty: "Bu görünümde pilot kaydı bulunamadı."
    },
    landing: {
      title: "OtelOS — Otel İşletme ve Kârlılık Platformu",
      subtitle:
        "Ciroyu değil net kârı yönetin: 9 entegre modül, tek veri omurgası, sıfır kör nokta",
      tabs: {
        overview: "Değer Vaadi & 9 Modül",
        packages: "Paketler",
        roi: "ROI Hesaplayıcı",
        demoRequest: "Demo Talebi"
      }
    }
  },
  en: {
    appTitle: "Hotel Management Platform",
    skipToContent: "Skip to main content",
    states: {
      loading: "Loading...",
      empty: "No records found.",
      errorTitle: "An error occurred",
      retry: "Retry",
      unauthorizedTitle: "Unauthorized",
      unauthorizedDesc: "You do not have permission to view this screen."
    },
    shell: {
      collapseSidebar: "Collapse sidebar",
      expandSidebar: "Expand sidebar",
      propertySwitcher: "Select Property",
      businessDate: "Business Date",
      commandPaletteButton: "Search (Ctrl+K)",
      themeLight: "Light Theme",
      themeDark: "Dark Theme",
      languageToggle: "TR / EN",
      nav: {
        home: "Home",
        pms: "PMS & Front Desk",
        pos: "POS & Folio",
        fb: "F&B Cost",
        finance: "Finance & USALI",
        rms: "RMS Revenue",
        channels: "Channels",
        energy: "Energy",
        dashboard: "Executive Dashboard",
        security: "Security & Backup",
        pilot: "Pilot & Demo",
        landing: "Showcase & Pricing",
        admin: "Admin",
        uiKit: "UI Kit Showcase"
      }
    },
    commandPalette: {
      title: "Quick Search & Command Palette",
      placeholder: "Search guest, room, reservation or page...",
      noResults: "No matching results found.",
      close: "Close",
      groups: {
        page: "Pages",
        guest: "Guests",
        room: "Rooms",
        reservation: "Reservations"
      }
    },
    components: {
      formula: "Formula",
      filterSearchPlaceholder: "Search in table...",
      savedViews: "Saved Views",
      exportCsv: "Export",
      clearFilters: "Clear",
      previous: "Previous",
      next: "Next",
      pageInfo: "Page",
      closePanel: "Close Panel",
      confirmCancel: "Cancel",
      confirmProceed: "Confirm",
      reasonLabel: "Action Reason (Recorded in audit log)",
      reasonPlaceholder: "Enter at least 10 characters explaining why...",
      reasonRequired: "You must enter a reason of at least 10 characters.",
      todayAttention: "Needs your attention today"
    },
    roles: {
      FRONT_DESK: "Front Desk",
      POS_CASHIER: "Kitchen & POS",
      ACCOUNTANT: "Accounting",
      PROPERTY_MANAGER: "Manager"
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
      grantButton: "Start Temporary Access",
      tenantsTab: "Tenants & Packages",
      supportTab: "Support Access",
      createTenant: "Create Tenant",
      tenantName: "Tenant Name",
      tenantSlug: "Tenant Slug",
      plan: "Plan",
      modules: "Enabled Modules",
      usage: "Usage Summary"
    },
    admin: {
      title: "Module 9: Administration",
      subtitle:
        "Users, role-permission matrix, approval engine, notifications, audit log, and property setup.",
      tabs: {
        users: "Users",
        matrix: "Role-Permission Matrix",
        approvals: "Approval Engine",
        notifications: "Notifications",
        audit: "Audit Log",
        wizard: "Property Setup & CSV"
      },
      kpis: {
        activeUsers: "Active Users",
        pendingApprovals: "Pending Approvals",
        unreadNotifications: "Unread Notifications",
        setupReadiness: "Setup Readiness"
      },
      inviteUser: "Invite User",
      deactivate: "Deactivate",
      assignRole: "Assign Property & Role",
      approve: "Approve",
      reject: "Reject",
      apply: "Apply",
      selfApprovalBlocked: "You cannot approve your own request",
      markRead: "Mark Read",
      compareBeforeAfter: "Compare Before / After",
      cloneTemplate: "Clone Property Template",
      csvImportTitle: "Bulk CSV Import",
      validateCsv: "Preview & Validate",
      commitCsv: "Commit Import"
    },
    pms: {
      title: "Module 1A: PMS Room Inventory & Reservations",
      subtitle:
        "Drag-and-drop tape chart, date-based inventory, 3-step booking wizard and guest profiles.",
      newReservation: "New Reservation",
      tabs: {
        tapeChart: "Tape Chart",
        lists: "Arrivals / Departures / In-House",
        inventory: "Daily Inventory",
        guests: "Guests & Groups"
      },
      kpis: {
        arrivals: "Today Arrivals",
        departures: "Today Departures",
        inHouse: "In-House Rooms",
        availableToSell: "Available to Sell"
      },
      wizard: {
        title: "3-Step New Reservation",
        step1: "1. Dates & Room Type",
        step2: "2. Guest & KVKK",
        step3: "3. Rate Plan & Confirm",
        next: "Next",
        back: "Back",
        submit: "Create Reservation"
      },
      lists: {
        arrivals: "Arrivals",
        departures: "Departures",
        inHouse: "In-House"
      },
      keyboardHint: "Keyboard: Move/extend reservation (←/→ shift day, +1/-1 extend night)"
    },
    frontDesk: {
      title: "Front Desk & Reception",
      subtitle: "Check-in, check-out, walk-in, room move, KBS & night audit",
      tabs: {
        overview: "Reception Home",
        housekeeping: "Housekeeping Board",
        maintenance: "Maintenance",
        lostFound: "Lost & Found",
        kbs: "KBS Submissions",
        nightAudit: "Night Audit"
      },
      actions: {
        checkIn: "Check In",
        checkOut: "Check Out",
        walkIn: "Walk-in",
        moveRoom: "Move Room",
        extendStay: "Extend Stay",
        runNightAudit: "Run / Resume Night Audit",
        createWorkOrder: "Create Work Order",
        recordLostFound: "Log Lost & Found",
        retryKbs: "Retry KBS"
      },
      fields: {
        roomNumber: "Room",
        idType: "ID Type",
        idNumber: "ID / Passport (Masked)",
        depositMinor: "Deposit (Minor)",
        earlyCheckIn: "Early Check-in",
        lateCheckOut: "Late Check-out",
        folioBalance: "Folio Balance",
        reason: "Reason",
        additionalNights: "Additional Nights"
      },
      roomStatuses: {
        CLEAN: "Clean",
        DIRTY: "Dirty",
        INSPECTED: "Inspected",
        OOO: "Out of Order",
        OOS: "Out of Service"
      },
      empty: "No records in this view."
    },
    pos: {
      title: "POS & Digital Folio",
      subtitle: "Touch sales grid, live check, kitchen display, and multi-window folio",
      tabs: {
        terminal: "Touch POS",
        kitchen: "Kitchen Display (KDS)",
        folio: "Digital Folio",
        shift: "Shift & Cash"
      },
      kpis: {
        dailyRevenue: "Daily POS Revenue",
        openChecks: "Open Checks",
        kitchenPending: "Kitchen Pending",
        shiftCash: "Expected Drawer Cash"
      },
      actions: {
        addToCheck: "Add to Check",
        sendToKitchen: "Send to Kitchen",
        postRoomCharge: "Charge to Room",
        payCash: "Cash Payment",
        payCard: "Card (Token) Payment",
        applyDiscount: "Apply Discount",
        reverseEntry: "Reverse Entry",
        transferWindow: "Transfer to Window",
        openShift: "Open Shift",
        closeShift: "Close Shift & Count",
        syncOffline: "Sync Offline Queue"
      },
      empty: "No POS or folio records in this view."
    },
    fbCost: {
      title: "F&B Cost Control",
      subtitle:
        "Recipe costing, immutable stock ledger, FEFO lot tracking, procurement, counts and variance",
      tabs: {
        recipes: "Recipes & Cost",
        stock: "Stock & FEFO Lots",
        procurement: "Procurement & 3-Way Match",
        count: "Mobile Count & Variance",
        menuMatrix: "Menu Engineering"
      },
      actions: {
        transfer: "Warehouse Transfer",
        waste: "Waste / Comp / Staff",
        receiveGoods: "Goods Receipt (Lot + Exp)",
        blindCount: "Start Blind Count",
        approveCount: "Approve Count Variance",
        refresh: "Refresh"
      },
      empty: "No F&B cost records in this view."
    },
    finance: {
      title: "Finance, USALI & Compliance",
      subtitle: "Double-entry ledger, USALI GOP tree, bank reconciliation and Turkey compliance",
      tabs: {
        trialBalance: "Trial Balance & Ledger",
        usali: "USALI & Mapping",
        reconciliation: "Reconciliation & Period",
        invoices: "Invoices & Aging",
        compliance: "Tax, e-Invoice & KVKK"
      },
      kpis: {
        trialBalance: "Trial Balance",
        gop: "USALI GOP",
        openReceivables: "Open AR/AP",
        pendingTasks: "Pending Recon / e-Invoice"
      },
      actions: {
        lockPeriod: "Lock Period",
        unlockPeriod: "Unlock Period",
        reconcile: "Match",
        retryEInvoice: "Retry",
        exportEDefter: "Export e-Ledger",
        drillDown: "Drill Down"
      },
      empty: "No finance records in this view."
    },
    energy: {
      title: "Energy & Leak Detection",
      subtitle: "Meter tree, explainable baseline, anomaly verification and savings optimization",
      tabs: {
        overview: "Heatmap & Baseline",
        meters: "Meter Tree & Data Entry",
        anomalies: "Anomalies & Verification",
        savings: "Savings & Floor Closure"
      },
      kpis: {
        monthlyCost: "Estimated Energy Cost",
        openAnomalies: "Open Anomaly Tasks",
        submeterVariance: "Main-Submeter Variance",
        verifiedSavings: "Verified Savings"
      },
      actions: {
        simulateLeak: "Simulate Water Leak",
        simulateHighOcc: "Simulate High Occupancy",
        addReading: "Add Reading",
        importCsv: "Import CSV",
        verifyTask: "Verify Task",
        markLeak: "Verified Leak",
        markFalseAlarm: "False Alarm",
        approveClosure: "Approve Floor Closure",
        rejectClosure: "Reject"
      },
      empty: "No energy records in this view."
    },
    rms: {
      title: "RMS Revenue Management",
      subtitle: "90-day heatmap, pickup curve, competitor rates, rule engine and approved pricing",
      tabs: {
        calendar: "90-Day Calendar & Compset",
        recommendations: "Recommendations & Approval",
        simulator: "Price Simulator",
        experiments: "Rules & A/B Experiments"
      },
      kpis: {
        occupancy: "Average Occupancy",
        adr: "ADR",
        revpar: "RevPAR",
        forecastMape: "Forecast Error (MAPE)"
      },
      actions: {
        approve: "Approve & Publish",
        bulkApprove: "Bulk Approve Selected",
        revert: "Revert",
        whyPrice: "Why this price?",
        simulate: "Simulate"
      },
      empty: "No RMS records in this view."
    },
    channels: {
      title: "Channel Integrations & Web Booking",
      subtitle:
        "Single channel manager hub, room/rate mapping, sync queue, reconciliation and direct web booking engine",
      tabs: {
        health: "Health & Net Revenue",
        mappings: "Room & Rate Mapping",
        sync: "Queue, Inbound & Reconciliation",
        webBooking: "Web Booking Engine"
      },
      kpis: {
        activeChannels: "Active Channels",
        queueAndDlq: "Queue / Dead-Letter",
        discrepancies: "Open Discrepancies",
        netRevenue: "Net Revenue (Post-Comm.)"
      },
      actions: {
        runReconciliation: "Run Reconciliation",
        retryJob: "Retry Manually",
        autoHeal: "Auto-Heal Discrepancies",
        pushSync: "Push Outbound Sync",
        completeBooking: "Complete Booking"
      },
      empty: "No channel records in this view."
    },
    dashboard: {
      title: "Executive Dashboard",
      subtitle:
        "Revenue-to-Net-Profit bridge, USALI alignment, leak radar and multi-property overview",
      tabs: {
        overview: "At a Glance",
        bridge: "Net Profit Bridge",
        leakRadar: "Leak Radar",
        multiProperty: "Multi-Property & FX",
        exports: "Exports & Email"
      },
      timeframes: {
        TODAY: "Today",
        MTD: "Month-to-Date",
        YTD: "Year-to-Date"
      },
      finality: {
        finalized: "Finalized",
        estimated: "Estimated (Open Period)"
      },
      actions: {
        exportPdf: "Export / Print PDF",
        exportExcel: "Export Excel (CSV)",
        triggerEmail: "Send Scheduled Email",
        createSchedule: "Add Email Schedule"
      },
      empty: "No dashboard data in this view."
    },
    security: {
      title: "Security, Performance & Reliability",
      subtitle:
        "STRIDE threat model, OWASP headers, SLO monitoring, PITR restore drills, KVKK incident response and data governance",
      tabs: {
        posture: "STRIDE & OWASP",
        slo: "SLO & Observability",
        backup: "Backup & Restore Drill",
        incidents: "Incident & KVKK",
        governance: "Data Governance"
      },
      actions: {
        rotateKey: "Rotate Key",
        runDrill: "Run Restore Drill",
        notifyKvkk: "Mark KVKK Notified"
      },
      empty: "No security or drill records in this view."
    },
    pilot: {
      title: "Pilot Operations & Demo Hub",
      subtitle:
        "12-month realistic demo data, one-click reset, role onboarding tour, baseline measurement, parallel run and 7-minute pitch",
      tabs: {
        demo: "12-Month Demo & Reset",
        tour: "Role Tour & Guide",
        baseline: "Pilot Baseline & Rollback",
        scenario: "7-Minute Presentation",
        feedback: "Pilot Feedback"
      },
      actions: {
        resetDemo: "One-Click Reset Demo Data",
        submitFeedback: "Submit Feedback"
      },
      empty: "No pilot records found in this view."
    },
    landing: {
      title: "OtelOS — Hotel Operations & Profitability Platform",
      subtitle:
        "Manage net profit, not just top-line revenue: 9 integrated modules, single data backbone",
      tabs: {
        overview: "Value Prop & 9 Modules",
        packages: "Packages",
        roi: "ROI Calculator",
        demoRequest: "Request Demo"
      }
    }
  }
} as const;

export function getMessages(locale: Locale = "tr") {
  return MESSAGES[locale] ?? MESSAGES.tr;
}
