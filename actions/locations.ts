/**
 * @file Seller Location Server Actions - Manages public map marker coordinates (PostGIS Point) for authenticated users.
 */

"use server";

import { revalidatePath } from "next/cache";
import { APP_ROUTES, PUBLIC_ROUTES } from "@/constants/routes";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  locationIdSchema,
  locationSchema,
  type LocationIdInput,
  type LocationInput,
} from "@/lib/validators/location";
import type { ActionResult } from "@/types/common";
import type { SellerLocation } from "@/types/domain";

function toPostGisPointWkt(lng: number, lat: number): string {
  return `SRID=4326;POINT(${lng} ${lat})`;
}

export async function upsertSellerLocation(
  input: LocationInput,
): Promise<ActionResult<SellerLocation>> {
  const parsed = locationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Data lokasi belum valid. Periksa kembali titik peta dan wilayah.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." },
    };
  }

  const { id, label, lng, lat, regency, district, addressNote, isPrimary } = parsed.data;

  if (isPrimary) {
    await supabase
      .from("locations")
      .update({ is_primary: false })
      .eq("owner_id", user.id);
  }

  const payload = {
    owner_id: user.id,
    label,
    point: toPostGisPointWkt(lng, lat),
    regency,
    district: district || null,
    address_note: addressNote || null,
    is_primary: isPrimary,
  };

  const query = id
    ? supabase
        .from("locations")
        .update(payload)
        .eq("id", id)
        .eq("owner_id", user.id)
        .select("id, owner_id, label, regency, district, address_note, is_primary, created_at")
        .single()
    : supabase
        .from("locations")
        .insert(payload)
        .select("id, owner_id, label, regency, district, address_note, is_primary, created_at")
        .single();

  const { data, error } = await query;

  if (error || !data) {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Gagal menyimpan titik lokasi. Coba lagi beberapa saat.",
      },
    };
  }

  revalidatePath(APP_ROUTES.PROFILE);
  revalidatePath(APP_ROUTES.LOT_NEW);
  revalidatePath(APP_ROUTES.MAP);
  revalidatePath(PUBLIC_ROUTES.PUBLIC_MAP);

  return {
    ok: true,
    data: {
      id: data.id,
      ownerId: data.owner_id,
      label: data.label,
      lng,
      lat,
      regency: data.regency,
      district: data.district,
      addressNote: data.address_note,
      isPrimary: data.is_primary,
      createdAt: data.created_at,
    },
  };
}

export async function setPrimaryLocation(
  input: LocationIdInput,
): Promise<ActionResult<{ readonly locationId: string }>> {
  const parsed = locationIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "ID lokasi tidak valid." },
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." },
    };
  }

  await supabase
    .from("locations")
    .update({ is_primary: false })
    .eq("owner_id", user.id);

  const { error } = await supabase
    .from("locations")
    .update({ is_primary: true })
    .eq("id", parsed.data.locationId)
    .eq("owner_id", user.id);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Gagal menetapkan lokasi utama." },
    };
  }

  revalidatePath(APP_ROUTES.PROFILE);
  revalidatePath(APP_ROUTES.LOT_NEW);
  return { ok: true, data: { locationId: parsed.data.locationId } };
}

export async function deleteLocation(
  input: LocationIdInput,
): Promise<ActionResult<{ readonly locationId: string }>> {
  const parsed = locationIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "ID lokasi tidak valid." },
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." },
    };
  }

  const { error } = await supabase
    .from("locations")
    .delete()
    .eq("id", parsed.data.locationId)
    .eq("owner_id", user.id);

  if (error) {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "Lokasi tidak dapat dihapus karena masih digunakan oleh lot panen.",
      },
    };
  }

  revalidatePath(APP_ROUTES.PROFILE);
  revalidatePath(APP_ROUTES.LOT_NEW);
  return { ok: true, data: { locationId: parsed.data.locationId } };
}
