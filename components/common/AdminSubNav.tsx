/**
 * @file AdminSubNav Component - Crisp horizontal navigation strip for switching across Nirsisa admin operational workspaces.
 */

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Scale,
  Tag,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import { APP_ROUTES } from "@/constants/routes";
import { cn } from "@/lib/utils";

interface AdminNavLink {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly exact?: boolean;
}

const ADMIN_NAV_LINKS: readonly AdminNavLink[] = [
  {
    href: APP_ROUTES.ADMIN,
    label: "Ringkasan",
    icon: Activity,
    exact: true,
  },
  {
    href: APP_ROUTES.ADMIN_VERIFICATION,
    label: "Verifikasi Akun",
    icon: UserCheck,
  },
  {
    href: APP_ROUTES.ADMIN_REFERENCE_PRICES,
    label: "Harga Acuan",
    icon: Tag,
  },
  {
    href: APP_ROUTES.ADMIN_DISPUTES,
    label: "Sengketa & Koreksi Grade",
    icon: Scale,
  },
] as const;

export function AdminSubNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigasi panel admin Nirsisa"
      className="border-b border-[#C4DEC9] bg-[#EBF4EC]/45"
    >
      <div className="w-full px-4 sm:px-6 lg:px-8 flex items-center gap-2 overflow-x-auto py-2.5">
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#014F2F] pr-2 border-r border-[#C4DEC9] shrink-0">
          Operasional Admin
        </span>

        {ADMIN_NAV_LINKS.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors shrink-0",
                isActive
                  ? "bg-[#014F2F] text-[#FEFEFE]"
                  : "text-[#355242] hover:bg-[#FEFEFE] hover:text-[#072E1B]",
              )}
            >
              <Icon
                size={14}
                className={isActive ? "text-[#8FD16A]" : "text-[#567564]"}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
