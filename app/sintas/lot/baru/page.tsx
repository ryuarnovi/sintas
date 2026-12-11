/**
 * @file New Lot Page (/sintas/lot/baru) - Farmer-only posting workspace for camera capture, Gemini AI grading, and publishing lots to the map.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Landmark, QrCode } from "lucide-react";
import { AppPageSkeleton } from "@/components/feedback/PageSkeletons";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LotCreateWizard } from "@/components/forms/LotCreateWizard";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { getCurrentWibDatetimeLocal } from "@/lib/format";
import { hasCompleteFarmerPayout } from "@/lib/storage";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Posting Lot Panen — SINTAS",
  description: "Potret panen sayur, dapatkan Grade A–D dari Gemini AI, dan tayangkan ke peta penjual SINTAS.",
};

async function NewLotContent() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(PUBLIC_ROUTES.LOGIN);
  }

  const [profileRes, contactRes, commoditiesRes, locationsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("role, ai_quota_monthly, ai_quota_used")
      .eq("id", user.id)
      .single(),
    supabase
      .from("profile_contacts")
      .select("bank_account_number, qris_image_path")
      .eq("profile_id", user.id)
      .maybeSingle(),
    supabase
      .from("commodities")
      .select("id, slug, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("locations")
      .select("id, label, regency, district, is_primary")
      .eq("owner_id", user.id)
      .order("is_primary", { ascending: false }),
  ]);

  if (profileRes.error || commoditiesRes.error || locationsRes.error) {
    throw new Error("Data form posting lot belum bisa dimuat.");
  }

  if (profileRes.data?.role !== "farmer") {
    redirect(APP_ROUTES.MAP);
  }

  if (!hasCompleteFarmerPayout(contactRes.data)) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-[#FEFEFE] overflow-hidden shadow-soft">
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-5 flex items-start gap-3.5">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 border border-amber-200">
            <Landmark size={20} aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-800">
              Syarat Wajib Sebelum Posting Lot
            </p>
            <h2 className="font-display text-lg font-bold text-[#072E1B]">
              Lengkapi Rekening Bank atau QRIS Anda Terlebih Dahulu
            </h2>
          </div>
        </div>

        <div className="p-6 space-y-4 text-sm text-[#355242]">
          <p className="leading-relaxed">
            Agar pembeli dapat melakukan transfer pembayaran saat pesanan dikonfirmasi pada mode{" "}
            <strong>Manual Pilot</strong>, setiap petani wajib mengisi minimal{" "}
            <strong>nomor rekening bank</strong> atau mengunggah <strong>gambar QRIS</strong> di
            halaman profil sebelum memposting sayur.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/45 p-3.5 flex items-start gap-2.5">
              <Landmark size={16} className="text-[#014F2F] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#072E1B]">Nomor Rekening Bank</p>
                <p className="text-[#567564] mt-0.5">
                  Nama bank, nomor rekening, dan nama pemilik rekening.
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/45 p-3.5 flex items-start gap-2.5">
              <QrCode size={16} className="text-[#014F2F] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#072E1B]">Gambar QRIS Petani</p>
                <p className="text-[#567564] mt-0.5">
                  Foto/PNG QRIS lapak agar pembeli bisa scan langsung.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-2">
            <Link
              href={`${APP_ROUTES.PROFILE}#payout-settings`}
              className="inline-flex items-center gap-2 rounded-xl bg-[#014F2F] px-5 py-2.5 text-sm font-semibold text-[#FEFEFE] hover:bg-[#072E1B] transition-colors"
            >
              <span>Isi Rekening & QRIS di Profil</span>
              <ArrowRight size={15} className="text-[#8FD16A]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const remainingAiQuota = Math.max(
    0,
    (profileRes.data?.ai_quota_monthly ?? 30) - (profileRes.data?.ai_quota_used ?? 0),
  );

  const commodities = (commoditiesRes.data ?? []).map((item) => ({
    id: item.id,
    slug: item.slug,
    name: item.name,
  }));

  const locations = (locationsRes.data ?? []).map((loc) => ({
    id: loc.id,
    label: loc.label,
    regency: loc.regency,
    district: loc.district,
    isPrimary: loc.is_primary,
  }));

  const defaultHarvestedAt = getCurrentWibDatetimeLocal();

  return (
    <LotCreateWizard
      commodities={commodities}
      locations={locations}
      remainingAiQuota={remainingAiQuota}
      defaultHarvestedAt={defaultHarvestedAt}
    />
  );
}

export default function NewLotPage() {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="pb-4 border-b border-[#C4DEC9] space-y-1.5">
        <div className="inline-flex items-center gap-2.5">
          <span aria-hidden="true" className="h-[2px] w-7 bg-[#65AF3E]" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#014F2F]">
            Kamera In-App · Gemini AI · Peta Stok
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#072E1B]">
          Posting Lot Panen Baru
        </h1>
        <p className="text-sm text-[#355242] max-w-2xl">
          Potret sayur langsung dari kamera untuk dinilai mutu Grade A–D oleh AI Gemini, lihat
          rekomendasi harga, lalu tayangkan sebagai marker di peta pembeli.
        </p>
      </div>

      <Suspense fallback={<AppPageSkeleton variant="form" />}>
        <NewLotContent />
      </Suspense>
    </div>
  );
}
