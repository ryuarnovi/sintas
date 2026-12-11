/**
 * @file Storage URL Helpers - Resolves public Supabase Storage paths or local static assets consistently across server and client views.
 */

export function resolvePublicStorageUrl(
  bucket: "lot-photos" | "farmer-qris",
  storagePath: string | null | undefined,
): string | null {
  if (!storagePath) {
    return null;
  }
  if (
    storagePath.startsWith("http://") ||
    storagePath.startsWith("https://") ||
    storagePath.startsWith("/")
  ) {
    return storagePath;
  }
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return baseUrl ? `${baseUrl}/storage/v1/object/public/${bucket}/${storagePath}` : null;
}

export function hasCompleteFarmerPayout(contact: {
  readonly bank_account_number?: string | null;
  readonly qris_image_path?: string | null;
} | null): boolean {
  if (!contact) return false;
  const hasBank = Boolean(contact.bank_account_number && contact.bank_account_number.trim().length >= 5);
  const hasQris = Boolean(contact.qris_image_path && contact.qris_image_path.trim().length > 0);
  return hasBank || hasQris;
}
