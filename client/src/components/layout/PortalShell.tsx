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
import { Button } from "../ui/Button";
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
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileMenuOpen]);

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
      <a
        href="#portal-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
      >
        Skip to workspace
      </a>

      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-[2px] md:hidden animate-in fade-in duration-150"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar (Desktop + Mobile Drawer) */}
      <aside
        aria-label={`${portalName} sidebar`}
        className={cn(
          "fixed inset-y-0 left-0 z-50 bg-card border-r border-border flex flex-col transition-all duration-200 ease-out md:sticky md:top-0 md:h-screen shrink-0",
          collapsed ? "md:w-[74px]" : "md:w-64",
          mobileMenuOpen ? "w-64 translate-x-0 shadow-2xl" : "w-64 -translate-x-full md:translate-x-0"
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            "h-14 border-b border-border flex items-center shrink-0",
            collapsed ? "px-3.5 justify-between md:px-2 md:justify-center" : "px-3.5 justify-between gap-2"
          )}
        >
          <Link
            to="/"
            className="flex items-center gap-2.5 min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-xs", brandAccentClass)}>
              <BrandIcon className="w-4 h-4" aria-hidden="true" />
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

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </Button>

          {!collapsed && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setCollapsed(true)}
              className="hidden md:inline-flex shrink-0"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              aria-expanded={true}
            >
              <PanelLeftClose className="w-4 h-4" />
            </Button>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label={navGroupLabel} className="p-3 flex-1 space-y-1 overflow-y-auto">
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
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileMenuOpen(false)}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  collapsed && "justify-center px-2",
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Compliance / Privacy Shield Callout */}
        {!collapsed && (
          <div className={cn("p-3.5 mx-3 mb-3 rounded-xl border text-[11px] space-y-1", shieldToneClass)}>
            <div className="flex items-center gap-1.5 font-bold">
              <ShieldIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{shieldTitle}</span>
            </div>
            <p className="leading-relaxed opacity-90 text-[10px]">{shieldDescription}</p>
          </div>
        )}

        {/* User Profile & Sign Out Footer */}
        <div
          className={cn(
            "p-3 border-t border-border flex items-center gap-2 shrink-0",
            collapsed ? "flex-col justify-center" : "justify-between"
          )}
        >
          <Link
            to={
              user?.role === "ADMIN"
                ? "/admin/profile"
                : user?.role === "LAWYER"
                  ? "/lawyer/profile"
                  : "/dashboard/profile"
            }
            className="flex items-center gap-2.5 min-w-0 rounded-lg hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            title="Edit Profile & Settings"
          >
            <div className="w-8 h-8 rounded-lg bg-secondary text-secondary-foreground font-bold flex items-center justify-center text-xs shrink-0 border border-border overflow-hidden">
              {user?.profileImage ? (
                <img src={user.profileImage} alt={user.fullName} className="w-full h-full object-cover" />
              ) : (
                initials
              )}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground truncate">{user?.fullName || "User"}</p>
                <p className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider truncate">
                  {user?.role}
                </p>
              </div>
            )}
          </Link>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={handleLogout}
            className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Command Header */}
        <header className="sticky top-0 z-30 h-14 border-b border-border bg-card/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </Button>

            {collapsed && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setCollapsed(false)}
                className="hidden md:inline-flex shrink-0"
                title="Expand sidebar"
                aria-label="Expand sidebar"
                aria-expanded={false}
              >
                <PanelLeftOpen className="w-4 h-4" />
              </Button>
            )}

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
              <Link to={breadcrumbBase.path} className="font-semibold hover:text-foreground transition-colors truncate">
                {breadcrumbBase.label}
              </Link>
              {activeNav && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-50" aria-hidden="true" />
                  <span className="font-semibold text-foreground truncate">{activeNav.label}</span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="rounded-xl border border-transparent hover:border-border"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-accent" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </Button>
            {topRightBadge}
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main id="portal-main-content" className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
