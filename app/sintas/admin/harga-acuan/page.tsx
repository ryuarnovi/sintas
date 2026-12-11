/**
 * @file Admin Reference Prices Page (/sintas/admin/harga-acuan) - Regional commodity price registry feeding the deterministic pricing engine.
 */

import type { Metadata } from "next";
import { Suspense } from "react";
import { Tag } from "lucide-react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { AppPageSkeleton } from "@/components/feedback/PageSkeletons";
import { ReferencePriceForm } from "@/components/forms/ReferencePriceForm";
import { formatRupiah } from "@/lib/format";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Harga Acuan · Admin SINTAS",
  description: "Kelola harga acuan komoditas sayur dan faktor pasokan per kabupaten/kota.",
};

function getCurrentWibDateString(): string {
  const wibNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return wibNow.toISOString().slice(0, 10);
}

async function ReferencePricesContent() {
  const adminClient = createAdminSupabaseClient();
  const [commoditiesRes, pricesRes] = await Promise.all([
    adminClient
      .from("commodities")
      .select("id, name, slug")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    adminClient
      .from("reference_prices")
      .select("id, commodity_id, regency, price_per_kg, supply_factor, effective_date")
      .order("effective_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(80),
  ]);

  if (commoditiesRes.error || pricesRes.error) {
    throw new Error("Daftar harga acuan komoditas belum bisa dimuat.");
  }

  const commodities = commoditiesRes.data ?? [];
  const commodityNameById = new Map(commodities.map((c) => [c.id, c.name]));
  const prices = pricesRes.data ?? [];

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-5 sm:p-6 space-y-1">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#014F2F]">
          Kalibrasi Mesin Harga
        </p>
        <h1 className="font-display text-2xl font-bold text-[#072E1B]">
          Manajemen Harga Acuan Wilayah
        </h1>
        <p className="text-xs sm:text-sm text-[#355242]">
          Setiap pembaruan harga acuan langsung dipakai saat petani menilai mutu lot baru dengan
          AI Gemini.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5">
          <ReferencePriceForm
            commodities={commodities}
            defaultEffectiveDate={getCurrentWibDateString()}
          />
        </div>

        <section className="lg:col-span-7 rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] overflow-hidden">
          <div className="px-5 py-3.5 bg-[#EBF4EC]/55 border-b border-[#C4DEC9] flex items-center justify-between gap-2">
            <h2 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#014F2F]">
              Daftar Harga Acuan Aktif ({prices.length})
            </h2>
          </div>

          {prices.length === 0 ? (
            <EmptyState
              icon={Tag}
              size="sm"
              title="Belum ada harga acuan tersimpan"
              description="Tambahkan harga acuan pertama melalui formulir di samping agar rekomendasi harga petani lebih akurat."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#C4DEC9] bg-[#F7FAF7] text-[#355242] font-mono text-[11px] uppercase">
                    <th className="py-3 px-4 font-bold">Komoditas</th>
                    <th className="py-3 px-4 font-bold">Wilayah</th>
                    <th className="py-3 px-4 font-bold text-right">Harga Acuan</th>
                    <th className="py-3 px-4 font-bold text-right">Pasokan</th>
                    <th className="py-3 px-4 font-bold text-right">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C4DEC9]/70">
                  {prices.map((row) => (
                    <tr key={row.id} className="hover:bg-[#EBF4EC]/25">
                      <td className="py-3 px-4 font-semibold text-[#072E1B]">
                        {commodityNameById.get(row.commodity_id) ?? "Komoditas"}
                      </td>
                      <td className="py-3 px-4 text-[#355242]">{row.regency}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-[#014F2F] tabular-nums">
                        {formatRupiah(row.price_per_kg)}/kg
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#355242] tabular-nums">
                        {Number(row.supply_factor).toFixed(2)}x
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#567564] tabular-nums">
                        {row.effective_date}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function AdminReferencePricesPage() {
  return (
    <Suspense fallback={<AppPageSkeleton variant="form" />}>
      <ReferencePricesContent />
    </Suspense>
  );
}
