/**
 * @file Marketing Route Group Layout - Provides landing page chrome (Lenis smooth scroll, floating NavbarPill, ScrollProgress, and Footer) for public /* routes.
 */

import type { ReactNode } from "react";
import { Footer } from "@/components/common/Footer";
import { LenisProvider } from "@/components/common/LenisProvider";
import { NavbarPill } from "@/components/common/NavbarPill";
import { ScrollProgress } from "@/components/common/ScrollProgress";

export default function MarketingLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <LenisProvider>
      <NavbarPill />
      <ScrollProgress />
      <div className="flex-1 flex flex-col">{children}</div>
      <Footer />
    </LenisProvider>
  );
}
