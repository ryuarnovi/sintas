/**
 * @file Authenticated Web App Navigation - Cohesive SINTAS workspace header with centered route rail, account menu popover, and mobile bottom bar for /sintas/*.
 */

"use client";

import {
  BadgeCheck,
  ClipboardList,
  Clock,
  LogOut,
  Map,
  Package,
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
  User,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/actions/auth";
import { APP_ROUTES } from "@/constants/routes";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { UserRole, VerificationStatus } from "@/types/domain";

interface AppNavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly roles: readonly UserRole[];
}

const DESKTOP_NAV_ITEMS: readonly AppNavItem[] = [
  {
    href: APP_ROUTES.MAP,
    label: "Peta Stok",
    icon: Map,
    roles: ["farmer", "buyer", "admin"],
  },
  {
    href: APP_ROUTES.MY_LOTS,
    label: "Lot Saya",
    icon: Package,
    roles: ["farmer"],
  },
  {
    href: APP_ROUTES.ORDERS,
    label: "Pesanan",
    icon: ClipboardList,
    roles: ["farmer", "buyer", "admin"],
  },
  {
    href: APP_ROUTES.ADMIN,
    label: "Admin",
    icon: ShieldCheck,
    roles: ["admin"],
  },
] as const;

const MOBILE_NAV_ITEMS: readonly AppNavItem[] = [
  {
    href: APP_ROUTES.MAP,
    label: "Peta",
    icon: Map,
    roles: ["farmer", "buyer", "admin"],
  },
  {
    href: APP_ROUTES.LOT_NEW,
    label: "Posting",
    icon: PlusCircle,
    roles: ["farmer"],
  },
  {
    href: APP_ROUTES.MY_LOTS,
    label: "Lot Saya",
    icon: Package,
    roles: ["farmer"],
  },
  {
    href: APP_ROUTES.ORDERS,
    label: "Pesanan",
    icon: ClipboardList,
    roles: ["farmer", "buyer", "admin"],
  },
  {
    href: APP_ROUTES.ADMIN,
    label: "Admin",
    icon: ShieldCheck,
    roles: ["admin"],
  },
  {
    href: APP_ROUTES.PROFILE,
    label: "Profil",
    icon: User,
    roles: ["farmer", "buyer", "admin"],
  },
] as const;

const ROLE_LABEL: Readonly<Record<UserRole, string>> = {
  farmer: "Petani",
  buyer: "Pembeli",
  admin: "Admin",
};

const WORKSPACE_SUBTITLE: Readonly<Record<UserRole, string>> = {
  farmer: "Workspace Petani",
  buyer: "Workspace Pembeli",
  admin: "Panel Admin",
};

const VERIFICATION_BADGE: Readonly<
  Record<
    VerificationStatus,
    {
      readonly label: string;
      readonly className: string;
      readonly icon: LucideIcon;
    }
  >
> = {
  verified: {
    label: "Terverifikasi",
    className: "bg-[#EBF4EC] text-[#014F2F] border-[#C4DEC9]",
    icon: BadgeCheck,
  },
  pending: {
    label: "Menunggu Verifikasi",
    className: "bg-amber-50 text-amber-800 border-amber-200",
    icon: Clock,
  },
  rejected: {
    label: "Verifikasi Ditolak",
    className: "bg-red-50 text-red-700 border-red-200",
    icon: ShieldAlert,
  },
};

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SN";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function isRouteActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export interface AppShellNavProps {
  readonly fullName: string;
  readonly email: string | null;
  readonly role: UserRole;
  readonly verificationStatus: VerificationStatus;
}

export function AppShellNav({
  fullName,
  email,
  role,
  verificationStatus,
}: AppShellNavProps) {
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  const desktopItems = DESKTOP_NAV_ITEMS.filter((item) => item.roles.includes(role));
  const initials = getInitials(fullName);
  const verificationMeta = VERIFICATION_BADGE[verificationStatus];
  const VerificationIcon = verificationMeta.icon;
  const isPostingActive = isRouteActive(pathname, APP_ROUTES.LOT_NEW);
  const isProfileActive = isRouteActive(pathname, APP_ROUTES.PROFILE);

  useEffect(() => {
    if (!accountMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAccountMenuOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [accountMenuOpen]);

  return (
    <header className="sticky top-0 z-40 shrink-0 h-16 border-b border-[#C4DEC9] bg-[#FEFEFE]/95 backdrop-blur-md shadow-[0_4px_20px_rgba(1,79,47,0.04)]">
        <div className="h-full w-full px-4 sm:px-6 lg:px-8 grid grid-cols-[1fr_auto] md:grid-cols-[1fr_auto_1fr] items-center gap-4">
          {/* Left: Official SINTAS Brand Lockup + Role Context */}
          <div className="flex items-center min-w-0">
            <Link
              href={APP_ROUTES.MAP}
              aria-label="SINTAS - Peta Stok Panen"
              className="inline-flex items-center gap-2.5 shrink-0 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#014F2F] rounded-xl"
            >
              <div className="relative size-9 shrink-0">
                <Image
                  src="/brand/sintas-ikon.png"
                  alt="Logo SINTAS"
                  fill
                  sizes="36px"
                  priority
                  className="object-contain transition-transform duration-200 group-hover:scale-105"
                />
              </div>
              <div className="flex flex-col">
                <span className="font-display text-[17px] font-bold tracking-tight text-[#014F2F] leading-none">
                  SINTAS
                </span>
                <span className="text-[11px] font-medium text-[#4A6857] tracking-tight mt-0.5 leading-none">
                  {WORKSPACE_SUBTITLE[role]}
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Segmented Navigation Track (Desktop) */}
          <nav
            aria-label="Navigasi aplikasi"
            className="hidden md:flex items-center gap-1 rounded-xl border border-[#C4DEC9]/85 bg-[#EBF4EC]/75 p-1"
          >
            {desktopItems.map((item) => {
              const Icon = item.icon;
              const isActive = isRouteActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#014F2F]",
                    isActive
                      ? "text-[#014F2F] font-semibold"
                      : "text-[#355242] hover:text-[#072E1B] hover:bg-[#FEFEFE]/55",
                  )}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="app-shell-active-pill"
                      transition={prefersReducedMotion ? { duration: 0 } : spring.snappy}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] shadow-[0_1px_3px_rgba(7,46,27,0.08)]"
                    />
                  ) : null}
                  <Icon
                    size={15}
                    className={cn(
                      "relative z-10 transition-colors",
                      isActive ? "text-[#65AF3E]" : "text-[#567564]",
                    )}
                    aria-hidden="true"
                  />
                  <span className="relative z-10 whitespace-nowrap">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Farmer Primary CTA + Account Popover Menu */}
          <div className="flex items-center justify-end gap-2.5">
            {role === "farmer" ? (
              <Link
                href={APP_ROUTES.LOT_NEW}
                className={cn(
                  "hidden md:inline-flex items-center gap-2 rounded-xl bg-[#014F2F] px-3.5 py-2 text-xs font-semibold text-[#FEFEFE] shadow-[0_6px_16px_-4px_rgba(1,79,47,0.38)] transition-all hover:bg-[#072E1B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#014F2F]",
                  isPostingActive && "ring-2 ring-[#65AF3E]/55 ring-offset-1",
                )}
              >
                <PlusCircle size={15} className="text-[#8FD16A]" aria-hidden="true" />
                <span className="whitespace-nowrap">Posting Lot</span>
              </Link>
            ) : null}

            <div ref={menuContainerRef} className="relative">
              <button
                type="button"
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                aria-controls="app-account-menu"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                className={cn(
                  "inline-flex items-center gap-2.5 rounded-xl border p-1 sm:px-2.5 sm:py-1.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#014F2F]",
                  accountMenuOpen || isProfileActive
                    ? "border-[#014F2F]/40 bg-[#EBF4EC]"
                    : "border-[#C4DEC9] bg-[#FEFEFE] hover:bg-[#EBF4EC]/65",
                )}
              >
                <span className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#014F2F] font-display text-xs font-bold tracking-tight text-[#FEFEFE]">
                  {initials}
                  {verificationStatus === "verified" ? (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-[#FEFEFE] bg-[#65AF3E]"
                    />
                  ) : null}
                </span>

                <span className="hidden sm:flex flex-col min-w-0 pr-0.5">
                  <span className="max-w-[130px] lg:max-w-[160px] truncate text-xs font-semibold text-[#072E1B] leading-tight">
                    {fullName}
                  </span>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#4A6857] leading-tight mt-0.5">
                    {ROLE_LABEL[role]}
                  </span>
                </span>
              </button>

              <AnimatePresence>
                {accountMenuOpen ? (
                  <motion.div
                    id="app-account-menu"
                    role="menu"
                    aria-label="Menu akun pengguna"
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
                    transition={prefersReducedMotion ? { duration: 0.1 } : spring.snappy}
                    className="absolute right-0 mt-2 w-72 origin-top-right rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-2 shadow-[0_18px_40px_-12px_rgba(7,46,27,0.18)]"
                  >
                    <div className="rounded-xl bg-[#EBF4EC]/65 p-3 border border-[#DCECE0]">
                      <div className="flex items-start gap-2.5">
                        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#014F2F] font-display text-xs font-bold text-[#FEFEFE]">
                          {initials}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-[#072E1B]">
                            {fullName}
                          </p>
                          {email ? (
                            <p className="truncate font-mono text-[11px] text-[#4A6857] mt-0.5">
                              {email}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center rounded-md border border-[#C4DEC9] bg-[#FEFEFE] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#014F2F]">
                          {ROLE_LABEL[role]}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold",
                            verificationMeta.className,
                          )}
                        >
                          <VerificationIcon size={12} aria-hidden="true" />
                          <span>{verificationMeta.label}</span>
                        </span>
                      </div>
                    </div>

                    <div className="mt-1.5 flex flex-col gap-0.5">
                      <Link
                        role="menuitem"
                        href={APP_ROUTES.PROFILE}
                        onClick={() => setAccountMenuOpen(false)}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                          isProfileActive
                            ? "bg-[#EBF4EC] text-[#014F2F] font-semibold"
                            : "text-[#072E1B] hover:bg-[#EBF4EC]/70",
                        )}
                      >
                        <User size={15} className="text-[#4A6857]" aria-hidden="true" />
                        <span>Profil & Lokasi</span>
                      </Link>

                      {role === "admin" ? (
                        <Link
                          role="menuitem"
                          href={APP_ROUTES.ADMIN}
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[#072E1B] hover:bg-[#EBF4EC]/70 transition-colors"
                        >
                          <ShieldCheck size={15} className="text-[#4A6857]" aria-hidden="true" />
                          <span>Panel Admin</span>
                        </Link>
                      ) : null}
                    </div>

                    <div className="my-1.5 border-t border-[#DCECE0]" />

                    <form action={signOut}>
                      <button
                        role="menuitem"
                        type="submit"
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <LogOut size={15} aria-hidden="true" />
                        <span>Keluar dari Akun</span>
                      </button>
                    </form>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>
  );
}

export function AppShellBottomNav({ role }: { readonly role: UserRole }) {
  const pathname = usePathname();
  const mobileItems = MOBILE_NAV_ITEMS.filter((item) => item.roles.includes(role));

  return (
    <nav
      aria-label="Navigasi bawah mobile"
      className="md:hidden shrink-0 z-50 w-full border-t border-[#C4DEC9] bg-[#FEFEFE]/96 backdrop-blur-md shadow-[0_-6px_24px_rgba(7,46,27,0.08)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-stretch justify-around h-16 px-1">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const isActive = isRouteActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex-1 flex flex-col items-center justify-center gap-1 min-h-[48px] px-1 text-[11px] font-medium transition-colors",
                isActive ? "text-[#014F2F] font-semibold" : "text-[#567564]",
              )}
            >
              <span
                className={cn(
                  "inline-flex items-center justify-center rounded-full px-3 py-1 transition-colors",
                  isActive ? "bg-[#EBF4EC] text-[#014F2F]" : "bg-transparent",
                )}
              >
                <Icon
                  size={18}
                  className={isActive ? "text-[#014F2F]" : "text-[#567564]"}
                  aria-hidden="true"
                />
              </span>
              <span className="leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
