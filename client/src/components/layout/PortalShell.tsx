import { useState, useEffect } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LogOut,
  Moon,
  Sun,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { NotificationBell } from "./NotificationBell";
import { cn } from "../../lib/utils";

export interface PortalNavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  exact?: boolean;
}

export interface PortalShellProps {
  portalName: string;
  brandIcon: LucideIcon;
  brandAccentClass: string;
  navGroupLabel: string;
  navItems: PortalNavItem[];
  shieldTitle: string;
  shieldDescription: string;
  shieldIcon: LucideIcon;
  shieldToneClass: string;
  topRightBadge?: React.ReactNode;
  breadcrumbBase: { label: string; path: string };
}

export function PortalShell({
  portalName,
  brandIcon: BrandIcon,
  brandAccentClass,
  navGroupLabel,
  navItems,
  shieldTitle,
  shieldDescription,
  shieldIcon: ShieldIcon,
  shieldToneClass,
  topRightBadge,
  breadcrumbBase,
}: PortalShellProps) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem("nyayapacket_sidebar_collapsed") === "true";
  });

  useEffect(() => {
    localStorage.setItem("nyayapacket_sidebar_collapsed", String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isActive = (item: PortalNavItem) => {
    if (item.exact) return location.pathname === item.path;
    return location.pathname.startsWith(item.path);
  };

  const activeNav = navItems.find((item) => isActive(item));
  const initials = (user?.fullName || user?.email || "U")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[1px] md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar (Desktop + Mobile Drawer) */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 bg-card border-r border-border flex flex-col transition-all duration-200 ease-out md:sticky md:top-0 md:h-screen shrink-0",
          collapsed ? "md:w-[74px]" : "md:w-64",
          mobileMenuOpen ? "w-64 translate-x-0" : "w-64 -translate-x-full md:translate-x-0"
        )}
      >
        {/* Brand Header */}
        <div className="h-14 px-4 border-b border-border flex items-center justify-between gap-2 shrink-0">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-xs", brandAccentClass)}>
              <BrandIcon className="w-4 h-4" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="font-heading font-extrabold text-sm tracking-tight text-foreground block truncate">
                  NyayaPacket
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block truncate">
                  {portalName}
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden md:flex p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="p-3 flex-1 space-y-1 overflow-y-auto">
          {!collapsed && (
            <p className="px-3 pt-1 pb-2 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              {navGroupLabel}
            </p>
          )}
          {navItems.map((item) => {
            const active = isActive(item);
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setMobileMenuOpen(false)}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all relative",
                  collapsed && "justify-center px-2",
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Compliance / Privacy Shield Callout */}
        {!collapsed && (
          <div className={cn("p-3.5 mx-3 mb-3 rounded-xl border text-[11px] space-y-1", shieldToneClass)}>
            <div className="flex items-center gap-1.5 font-bold">
              <ShieldIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{shieldTitle}</span>
            </div>
            <p className="leading-relaxed opacity-90 text-[10px]">{shieldDescription}</p>
          </div>
        )}

        {/* User Profile & Sign Out Footer */}
        <div className="p-3 border-t border-border flex items-center justify-between gap-2 shrink-0">
          <div className={cn("flex items-center gap-2.5 min-w-0", collapsed && "mx-auto")}>
            <div className="w-8 h-8 rounded-lg bg-secondary text-secondary-foreground font-bold flex items-center justify-center text-xs shrink-0 border border-border">
              {initials}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground truncate">{user?.fullName || "User"}</p>
                <p className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider truncate">
                  {user?.role}
                </p>
              </div>
            )}
          </div>

          {!collapsed && (
            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Command Header */}
        <header className="sticky top-0 z-30 h-14 border-b border-border bg-card/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 rounded-lg text-foreground hover:bg-muted"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
              <Link to={breadcrumbBase.path} className="font-semibold hover:text-foreground transition-colors truncate">
                {breadcrumbBase.label}
              </Link>
              {activeNav && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-50" />
                  <span className="font-semibold text-foreground truncate">{activeNav.label}</span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell />
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            {topRightBadge}
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
