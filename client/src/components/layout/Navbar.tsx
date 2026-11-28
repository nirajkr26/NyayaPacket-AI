import { useState, useRef, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { NotificationBell } from "./NotificationBell";
import { cn } from "../../lib/utils";
import {
  Scale,
  Sun,
  Moon,
  Menu,
  X,
  LogOut,
  User,
  Shield,
  Briefcase,
  ChevronDown,
  LayoutDashboard,
} from "lucide-react";

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!userDropdownOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setUserDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [userDropdownOpen]);

  const getDashboardPath = () => {
    if (!user) return "/login";
    if (user.role === "ADMIN") return "/admin/dashboard";
    if (user.role === "LAWYER") return "/lawyer/dashboard";
    return "/dashboard";
  };

  const getProfilePath = () => {
    if (!user) return "/login";
    if (user.role === "ADMIN") return "/admin/profile";
    if (user.role === "LAWYER") return "/lawyer/profile";
    return "/dashboard/profile";
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    if (location.pathname === "/") {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const userInitial = (
    (user?.fullName && user.fullName.charAt(0)) ||
    (user?.email && user.email.charAt(0)) ||
    "U"
  ).toUpperCase();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-card/85 backdrop-blur-md transition-colors">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-accent shadow-sm group-hover:scale-[1.03] transition-transform border border-border/20">
            <Scale className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-heading text-base sm:text-lg font-bold tracking-tight text-foreground">
                NyayaPacket
              </span>
              <Badge variant="warning" size="sm" className="uppercase tracking-wider font-extrabold">
                AI
              </Badge>
            </div>
            <p className="text-[10px] text-muted-foreground font-semibold tracking-wider uppercase leading-none mt-0.5">
              Indian Legal Aid Platform
            </p>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1 text-sm font-medium">
          <Link
            to="/"
            className={cn(
              "px-3 py-1.5 rounded-lg transition-colors",
              location.pathname === "/" && !location.hash
                ? "text-foreground bg-muted/70 font-semibold"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            )}
          >
            Home
          </Link>
          <Link
            to="/lawyers"
            className={cn(
              "px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5",
              location.pathname.startsWith("/lawyers")
                ? "text-foreground bg-muted/70 font-semibold"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            )}
          >
            <Briefcase className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Find Advocate
          </Link>
          <Link
            to="/#features"
            onClick={() => scrollToSection("features")}
            className={cn(
              "px-3 py-1.5 rounded-lg transition-colors",
              location.hash === "#features"
                ? "text-foreground bg-muted/70 font-semibold"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            )}
          >
            How it Works
          </Link>
          <Link
            to="/#faq"
            onClick={() => scrollToSection("faq")}
            className={cn(
              "px-3 py-1.5 rounded-lg transition-colors",
              location.hash === "#faq"
                ? "text-foreground bg-muted/70 font-semibold"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            )}
          >
            FAQ
          </Link>
        </nav>

        {/* Desktop Action Controls */}
        <div className="hidden md:flex items-center gap-2">
          {isAuthenticated && user && <NotificationBell />}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="rounded-xl border border-transparent hover:border-border"
          >
            {theme === "dark" ? (
              <Sun className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
            ) : (
              <Moon className="h-4.5 w-4.5" aria-hidden="true" />
            )}
          </Button>

          {isAuthenticated && user ? (
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserDropdownOpen((prev) => !prev)}
                aria-expanded={userDropdownOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-xl border border-border bg-background/60 px-2.5 py-1.5 text-sm font-medium hover:bg-muted/70 hover:border-foreground/20 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground shrink-0 overflow-hidden">
                  {user.profileImage ? (
                    <img src={user.profileImage} alt={user.fullName} className="w-full h-full object-cover" />
                  ) : (
                    userInitial
                  )}
                </div>
                <div className="text-left hidden lg:block">
                  <p className="text-xs font-semibold leading-tight text-foreground max-w-[130px] truncate">
                    {user.fullName}
                  </p>
                  <span className="text-[10px] text-accent font-bold uppercase tracking-wider leading-none">
                    {user.role}
                  </span>
                </div>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 text-muted-foreground transition-transform duration-150",
                    userDropdownOpen && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </button>

              {userDropdownOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-2xl border border-border bg-card p-1.5 shadow-2xl dark:shadow-[0_20px_50px_rgba(0,0,0,0.55)] text-card-foreground z-50 animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="px-2.5 py-2 border-b border-border/70 mb-1">
                    <p className="text-xs font-semibold text-foreground truncate">{user.fullName}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{user.email}</p>
                  </div>
                  <Link
                    to={getDashboardPath()}
                    role="menuitem"
                    onClick={() => setUserDropdownOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                  >
                    {user.role === "ADMIN" ? (
                      <Shield className="h-4 w-4 text-accent" aria-hidden="true" />
                    ) : (
                      <User className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                    )}
                    Go to Portal Dashboard
                  </Link>
                  <Link
                    to={getProfilePath()}
                    role="menuitem"
                    onClick={() => setUserDropdownOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                  >
                    <LayoutDashboard className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    Profile &amp; Settings
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      logout();
                      navigate("/");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Sign In
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="default" size="sm">
                  Get Started
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="flex md:hidden items-center gap-1.5">
          {isAuthenticated && user && <NotificationBell />}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <Sun className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
            ) : (
              <Moon className="h-4.5 w-4.5" aria-hidden="true" />
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile Menu Panel */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-border bg-card p-4 shadow-lg animate-in slide-in-from-top-2 duration-150">
          <nav aria-label="Mobile navigation" className="space-y-1 pb-3">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              Home
            </Link>
            <Link
              to="/lawyers"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              <Briefcase className="h-4 w-4 text-accent" aria-hidden="true" />
              Find Advocate
            </Link>
            <Link
              to="/#features"
              onClick={() => scrollToSection("features")}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              How it Works
            </Link>
            <Link
              to="/#faq"
              onClick={() => scrollToSection("faq")}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              FAQ
            </Link>
          </nav>

          <div className="border-t border-border pt-3 space-y-2">
            {isAuthenticated ? (
              <>
                <Link to={getDashboardPath()} onClick={() => setMobileMenuOpen(false)} className="block">
                  <Button variant="default" className="w-full" leftIcon={<LayoutDashboard className="w-4 h-4" />}>
                    My Portal
                  </Button>
                </Link>
                <Button
                  type="button"
                  variant="destructive-outline"
                  className="w-full"
                  leftIcon={<LogOut className="w-4 h-4" />}
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                    navigate("/");
                  }}
                >
                  Sign Out
                </Button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="default" className="w-full">
                    Get Started
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
