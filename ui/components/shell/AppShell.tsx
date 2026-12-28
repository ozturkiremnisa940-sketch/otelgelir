"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { PHASE2_SEED, PHASE3_DEMO_DATA } from "@/data/seed";
import { formatBusinessDate } from "@/ui/i18n/format";
import { getMessages } from "@/ui/i18n/messages";
import { useTheme } from "@/ui/components/ThemeProvider";
import { useToast } from "@/ui/components/kit/Toast";
import { StatusBadge } from "@/ui/components/kit/StatusBadge";
import { CommandPalette } from "@/ui/components/shell/CommandPalette";

interface AppShellProps {
  readonly children: ReactNode;
  readonly activePropertyId?: string;
  readonly onPropertyChange?: (propertyId: string) => void;
}

export function AppShell({
  children,
  activePropertyId: controlledPropertyId,
  onPropertyChange
}: AppShellProps) {
  const pathname = usePathname();
  const { theme, toggleTheme, locale, setLocale } = useTheme();
  const { notify } = useToast();
  const t = getMessages(locale);

  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [internalPropertyId, setInternalPropertyId] = useState<string>(
    PHASE2_SEED.properties[0]?.id ?? ""
  );

  const activePropertyId = controlledPropertyId ?? internalPropertyId;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const navItems = [
    { href: "/", icon: "⌂", label: t.shell.nav.home },
    { href: "/dashboard", icon: "◆", label: t.shell.nav.dashboard },
    { href: "/pms", icon: "🛏", label: t.shell.nav.pms },
    { href: "/front-desk", icon: "🛎", label: t.frontDesk.title },
    { href: "/pos", icon: "🍽", label: t.pos.title },
    { href: "/fb-cost", icon: "📦", label: t.shell.nav.fb },
    { href: "/finance", icon: "₺", label: t.shell.nav.finance },
    { href: "/rms", icon: "📈", label: t.shell.nav.rms },
    { href: "/channels", icon: "⇄", label: t.shell.nav.channels },
    { href: "/energy", icon: "⚡", label: t.shell.nav.energy },
    { href: "/security", icon: "🛡", label: t.shell.nav.security },
    { href: "/pilot", icon: "🚀", label: t.shell.nav.pilot },
    { href: "/landing", icon: "✦", label: t.shell.nav.landing },
    { href: "/admin", icon: "⚙", label: t.shell.nav.admin },
    { href: "/ui-kit", icon: "◈", label: t.shell.nav.uiKit },
    { href: "/sessions", icon: "⌘", label: t.sessions.title },
    { href: "/platform-admin", icon: "★", label: "Platform" },
    { href: "/login", icon: "→", label: t.auth.submitLogin }
  ];

  const handlePropertySwitch = (nextId: string) => {
    setInternalPropertyId(nextId);
    onPropertyChange?.(nextId);
    const prop = PHASE2_SEED.properties.find((p) => p.id === nextId);
    if (prop) {
      notify(`${prop.name} (${prop.code})`, "info");
    }
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        {t.skipToContent}
      </a>

      <aside
        className="app-sidebar"
        data-collapsed={collapsed ? "true" : "false"}
        aria-label="Ana Menü"
      >
        <div className="app-sidebar-brand">
          <Link href="/" className="app-sidebar-logo">
            <span className="app-sidebar-badge" aria-hidden="true">
              O
            </span>
            {!collapsed && <span className="sidebar-label">OtelOS</span>}
          </Link>
          <button
            type="button"
            className="ui-btn ui-btn-ghost"
            aria-expanded={!collapsed}
            aria-label={collapsed ? t.shell.expandSidebar : t.shell.collapseSidebar}
            onClick={() => setCollapsed((c) => !c)}
            style={{ color: "#ffffff", minWidth: "44px", minHeight: "44px" }}
          >
            {collapsed ? "»" : "«"}
          </button>
        </div>

        <nav className="app-sidebar-nav">
          {navItems.map((item) => {
            const isCurrent = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="app-nav-link"
                aria-current={isCurrent ? "page" : undefined}
                title={item.label}
              >
                <span aria-hidden="true">{item.icon}</span>
                {!collapsed && <span className="sidebar-label">{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="app-main-column">
        <header className="app-topbar">
          <div className="app-topbar-group">
            <label
              htmlFor="property-switcher"
              className="sr-only"
              style={{ position: "absolute", left: "-9999px" }}
            >
              {t.shell.propertySwitcher}
            </label>
            <select
              id="property-switcher"
              className="ui-select"
              value={activePropertyId}
              onChange={(e) => handlePropertySwitch(e.target.value)}
              aria-label={t.shell.propertySwitcher}
            >
              {PHASE2_SEED.properties.map((prop) => (
                <option key={prop.id} value={prop.id}>
                  {prop.name} ({prop.code})
                </option>
              ))}
            </select>

            <StatusBadge
              tone="info"
              label={`${t.shell.businessDate}: ${formatBusinessDate(PHASE3_DEMO_DATA.activeBusinessDate, locale)}`}
            />
          </div>

          <div className="app-topbar-group">
            <button
              type="button"
              className="ui-btn"
              onClick={() => setPaletteOpen(true)}
              aria-keyshortcuts="Control+K"
            >
              {t.shell.commandPaletteButton}
            </button>

            <button
              type="button"
              className="ui-btn"
              onClick={toggleTheme}
              aria-label={theme === "light" ? t.shell.themeDark : t.shell.themeLight}
            >
              {theme === "light" ? "☾" : "☀"}
            </button>

            <button
              type="button"
              className="ui-btn"
              onClick={() => setLocale(locale === "tr" ? "en" : "tr")}
              aria-label={t.shell.languageToggle}
            >
              {locale.toUpperCase()}
            </button>
          </div>
        </header>

        <main id="main-content" className="app-content" tabIndex={-1}>
          {children}
        </main>
      </div>

      {/* Mobil Alt Menü (<= 640px) */}
      <nav className="mobile-bottom-nav" aria-label="Mobil Gezinme">
        <Link
          href="/"
          className="mobile-bottom-link"
          aria-current={pathname === "/" ? "page" : undefined}
        >
          <span aria-hidden="true">⌂</span>
          <span>{t.shell.nav.home}</span>
        </Link>
        <button type="button" className="mobile-bottom-link" onClick={() => setPaletteOpen(true)}>
          <span aria-hidden="true">⌕</span>
          <span>Ctrl+K</span>
        </button>
        <Link
          href="/ui-kit"
          className="mobile-bottom-link"
          aria-current={pathname === "/ui-kit" ? "page" : undefined}
        >
          <span aria-hidden="true">◈</span>
          <span>UI Kit</span>
        </Link>
        <Link
          href="/sessions"
          className="mobile-bottom-link"
          aria-current={pathname === "/sessions" ? "page" : undefined}
        >
          <span aria-hidden="true">⌘</span>
          <span>{t.sessions.title.split(" ")[0]}</span>
        </Link>
      </nav>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        activePropertyId={activePropertyId}
        locale={locale}
      />
    </div>
  );
}
