/**
 * @file Admin Layout Guard (/sintas/admin/*) - Enforces authoritative admin role verification and renders the admin workspace sub-navigation.
 */

import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AdminSubNav } from "@/components/common/AdminSubNav";
import { AppPageSkeleton } from "@/components/feedback/PageSkeletons";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { getAuthContext } from "@/lib/auth/session";

async function AdminRoleGuard({ children }: { readonly children: ReactNode }) {
  const auth = await getAuthContext();

  if (!auth) {
    redirect(`${PUBLIC_ROUTES.LOGIN}?next=${encodeURIComponent(APP_ROUTES.ADMIN)}`);
  }

  const { profile } = auth;

  if (profile?.role !== "admin") {
    redirect(APP_ROUTES.MAP);
  }

  return (
    <div className="flex-1 flex flex-col">
      <AdminSubNav />
      <div className="w-full px-4 sm:px-6 lg:px-8 py-6">{children}</div>
    </div>
  );
}

export default function AdminLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <Suspense
      fallback={
        <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
          <AppPageSkeleton />
        </div>
      }
    >
      <AdminRoleGuard>{children}</AdminRoleGuard>
    </Suspense>
  );
}
