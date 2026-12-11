/**
 * @file Authenticated Web App Layout - Authoritative server session guard and crisp SINTAS workspace shell for /sintas/*.
 */

import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AppShellBottomNav, AppShellNav } from "@/components/common/AppShellNav";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(PUBLIC_ROUTES.LOGIN);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, verification_status")
    .eq("id", user.id)
    .maybeSingle();

  const fullName = profile?.full_name || user.email?.split("@")[0] || "Pengguna";
  const role = profile?.role ?? "buyer";
  const verificationStatus = profile?.verification_status ?? "pending";

  return (
    <div className="h-dvh overflow-hidden flex flex-col md:h-auto md:min-h-screen md:overflow-visible bg-[#FEFEFE] text-[#072E1B]">
      <AppShellNav
        fullName={fullName}
        email={user.email ?? null}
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
