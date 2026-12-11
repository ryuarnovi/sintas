/**
 * @file Profile Page (/sintas/profil) - Server Component loading authenticated user profile, private contacts, and public map locations.
 */

import type { Metadata } from "next";
import { AppPageSkeleton } from "@/components/feedback/PageSkeletons";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProfileSettingsClient } from "@/components/forms/ProfileSettingsClient";
import { DEFAULT_MAP_CENTER } from "@/constants/map";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { parsePostGisPoint } from "@/lib/geo";
import { resolvePublicStorageUrl } from "@/lib/storage";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  BuyerSegmentId,
  ProfileContact,
  SellerLocation,
  UserProfile,
} from "@/types/domain";

export const metadata: Metadata = {
  title: "Profil & Lokasi — SINTAS",
  description: "Kelola identitas akun, kontak transaksi, dan titik marker lokasi penjual di peta SINTAS.",
};

async function ProfileContent() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(PUBLIC_ROUTES.LOGIN);
  }

  const [profileRes, contactRes, locationsRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase
      .from("profile_contacts")
      .select("*")
      .eq("profile_id", user.id)
      .maybeSingle(),
    supabase
      .from("locations")
      .select("id, owner_id, label, point, regency, district, address_note, is_primary, created_at")
      .eq("owner_id", user.id)
      .order("is_primary", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  if (profileRes.error || locationsRes.error) {
    throw new Error("Data profil belum bisa dimuat.");
  }

  const rawProfile = profileRes.data;
  const profile: UserProfile = {
    id: user.id,
    role: rawProfile?.role ?? "buyer",
    fullName: rawProfile?.full_name ?? user.email?.split("@")[0] ?? "Pengguna",
    farmerGroup: rawProfile?.farmer_group ?? null,
    buyerSegment: (rawProfile?.buyer_segment as BuyerSegmentId | null) ?? null,
    verificationStatus: rawProfile?.verification_status ?? "pending",
    aiQuotaMonthly: rawProfile?.ai_quota_monthly ?? 30,
    aiQuotaUsed: rawProfile?.ai_quota_used ?? 0,
    avatarPath: rawProfile?.avatar_path ?? null,
    createdAt: rawProfile?.created_at ?? new Date().toISOString(),
    updatedAt: rawProfile?.updated_at ?? new Date().toISOString(),
  };

  const contact: ProfileContact | null = contactRes.data
    ? {
        profileId: contactRes.data.profile_id,
        phone: contactRes.data.phone,
        whatsappNumber: contactRes.data.whatsapp_number,
        notes: contactRes.data.notes,
        bankName: contactRes.data.bank_name,
        bankAccountNumber: contactRes.data.bank_account_number,
        bankAccountHolder: contactRes.data.bank_account_holder,
        qrisImagePath: contactRes.data.qris_image_path,
        updatedAt: contactRes.data.updated_at,
      }
    : null;
  const qrisPreviewUrl = resolvePublicStorageUrl("farmer-qris", contact?.qrisImagePath);

  const locations: SellerLocation[] = (locationsRes.data ?? []).map((row) => {
    const parsedCoords = parsePostGisPoint(row.point);
    return {
      id: row.id,
      ownerId: row.owner_id,
      label: row.label,
      lng: parsedCoords?.lng ?? DEFAULT_MAP_CENTER.lng,
      lat: parsedCoords?.lat ?? DEFAULT_MAP_CENTER.lat,
      regency: row.regency,
      district: row.district,
      addressNote: row.address_note,
      isPrimary: row.is_primary,
      createdAt: row.created_at,
    };
  });

  return (
    <ProfileSettingsClient
      email={user.email ?? ""}
      profile={profile}
      contact={contact}
      qrisPreviewUrl={qrisPreviewUrl}
      locations={locations}
    />
  );
}

export default function ProfilePage() {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <Suspense fallback={<AppPageSkeleton variant="form" />}>
        <ProfileContent />
      </Suspense>
    </div>
  );
}
