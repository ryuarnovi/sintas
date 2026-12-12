/**
 * @file Authenticated Web App Layout - Authoritative server session guard and crisp SINTAS workspace shell for /sintas/*.
 */

import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AppShellBottomNav, AppShellNav } from "@/components/common/AppShellNav";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { getAuthContext } from "@/lib/auth/session";

function AppShellSkeleton() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FEFEFE]">
      <div className="h-16 border-b border-[#C4DEC9] bg-[#FEFEFE]" />
      <div className="flex-1 w-full p-6">
        <div className="h-64 rounded-xl bg-[#EBF4EC] animate-pulse" />
      </div>
    </div>
  );
}

// Memverifikasi sesi secara otoritatif di server (bukan hanya proxy.ts) dan memuat profil untuk AppShellNav.
async function AuthenticatedAppShell({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const auth = await getAuthContext();

  if (!auth) {
    redirect(PUBLIC_ROUTES.LOGIN);
  }

  const { profile, email } = auth;

  const fullName = profile?.full_name || email?.split("@")[0] || "Pengguna";
  const role = profile?.role ?? "buyer";
  const verificationStatus = profile?.verification_status ?? "pending";

  return (
    <div className="h-dvh overflow-hidden flex flex-col md:h-auto md:min-h-screen md:overflow-visible bg-[#FEFEFE] text-[#072E1B]">
      <AppShellNav
        fullName={fullName}
        email={email}
        role={role}
        verificationStatus={verificationStatus}
      />
      <main className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain md:overflow-visible flex flex-col">
        {children}
      </main>
      <AppShellBottomNav role={role} />
    </div>
  );
}

export default function SintasAppLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </Suspense>
  );
}
