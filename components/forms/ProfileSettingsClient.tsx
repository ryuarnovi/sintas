/**
 * @file ProfileSettingsClient Component - Editorial profile & seller location workspace using crisp SINTAS hairline architecture.
 */

"use client";

import Link from "next/link";
import { AI_PLANS } from "@/constants/aiPlans";
import type { AiQuotaStatus } from "@/lib/ai/quota";
import { APP_ROUTES } from "@/constants/routes";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Clock,
  Landmark,
  Loader2,
  LogOut,
  MapPin,
  Plus,
  QrCode,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { signOut } from "@/actions/auth";
import {
  deleteLocation,
  setPrimaryLocation,
  upsertSellerLocation,
} from "@/actions/locations";
import {
  updateFarmerPayoutSettings,
  updateProfileContact,
  updateUserProfile,
} from "@/actions/profile";
import { BuyerSegmentSelector } from "@/components/forms/BuyerSegmentSelector";
import { FORM_INPUT_CLASS, FormField } from "@/components/forms/FormField";
import { LocationPicker } from "@/components/map/LocationPicker";
import { Button } from "@/components/ui/Button";
import { DEFAULT_MAP_CENTER } from "@/constants/map";
import type {
  BuyerSegmentId,
  ProfileContact,
  SellerLocation,
  UserProfile,
} from "@/types/domain";
import type { GeoCoordinates } from "@/types/map";

export interface ProfileSettingsClientProps {
  readonly email: string;
  readonly profile: UserProfile;
  readonly aiQuota: AiQuotaStatus;
  readonly contact: ProfileContact | null;
  readonly qrisPreviewUrl: string | null;
  readonly locations: readonly SellerLocation[];
}

export function ProfileSettingsClient({
  email,
  profile,
  aiQuota,
  contact,
  qrisPreviewUrl,
  locations,
}: ProfileSettingsClientProps) {
  const router = useRouter();
  const [isProfilePending, startProfileTransition] = useTransition();
  const [isContactPending, startContactTransition] = useTransition();
  const [isPayoutPending, startPayoutTransition] = useTransition();
  const [isLocationPending, startLocationTransition] = useTransition();

  const [fullName, setFullName] = useState(profile.fullName);
  const [farmerGroup, setFarmerGroup] = useState(profile.farmerGroup ?? "");
  const [buyerSegment, setBuyerSegment] = useState<BuyerSegmentId | "">(
    profile.buyerSegment ?? "",
  );

  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [whatsappNumber, setWhatsappNumber] = useState(contact?.whatsappNumber ?? "");
  const [contactNotes, setContactNotes] = useState(contact?.notes ?? "");

  const [bankName, setBankName] = useState(contact?.bankName ?? "");
  const [bankAccountNumber, setBankAccountNumber] = useState(contact?.bankAccountNumber ?? "");
  const [bankAccountHolder, setBankAccountHolder] = useState(
    contact?.bankAccountHolder ?? profile.fullName,
  );
  const [qrisFile, setQrisFile] = useState<File | null>(null);
  const [localQrisPreview, setLocalQrisPreview] = useState<string | null>(qrisPreviewUrl);

  const hasPayoutReady =
    bankAccountNumber.trim().length >= 5 || Boolean(contact?.qrisImagePath || qrisFile);

  const [locLabel, setLocLabel] = useState("");
  const [locRegency, setLocRegency] = useState("Kota Semarang");
  const [locDistrict, setLocDistrict] = useState("");
  const [locAddressNote, setLocAddressNote] = useState("");
  const [locIsPrimary, setLocIsPrimary] = useState(locations.length === 0);
  const [locCoords, setLocCoords] = useState<GeoCoordinates>({
    lng: DEFAULT_MAP_CENTER.lng,
    lat: DEFAULT_MAP_CENTER.lat,
  });

  function handleQrisFileChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0] ?? null;
    setQrisFile(file);
    if (file) {
      setLocalQrisPreview(URL.createObjectURL(file));
    }
  }

  function handleSavePayout(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    startPayoutTransition(async () => {
      const formData = new FormData();
      formData.set("bankName", bankName);
      formData.set("bankAccountNumber", bankAccountNumber);
      formData.set("bankAccountHolder", bankAccountHolder);
      formData.set("existingQrisPath", contact?.qrisImagePath ?? "");
      if (qrisFile) {
        formData.set("qrisFile", qrisFile);
      }

      const result = await updateFarmerPayoutSettings(formData);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      setQrisFile(null);
      toast.success("Rekening bank & QRIS petani berhasil disimpan.");
      router.refresh();
    });
  }

  function handleSaveProfile(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    startProfileTransition(async () => {
      const result = await updateUserProfile({
        fullName,
        farmerGroup: profile.role === "farmer" ? farmerGroup || null : null,
        buyerSegment: profile.role === "buyer" ? buyerSegment || null : null,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success("Profil berhasil diperbarui.");
      router.refresh();
    });
  }

  function handleSaveContact(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    startContactTransition(async () => {
      const result = await updateProfileContact({
        phone: phone || null,
        whatsappNumber: whatsappNumber || null,
        notes: contactNotes || null,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success("Kontak transaksi berhasil disimpan.");
      router.refresh();
    });
  }

  function handleAddLocation(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    startLocationTransition(async () => {
      const result = await upsertSellerLocation({
        label: locLabel,
        regency: locRegency,
        district: locDistrict || null,
        addressNote: locAddressNote || null,
        lng: locCoords.lng,
        lat: locCoords.lat,
        isPrimary: locIsPrimary,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      setLocLabel("");
      setLocDistrict("");
      setLocAddressNote("");
      setLocIsPrimary(false);
      toast.success("Titik lokasi berhasil disimpan.");
      router.refresh();
    });
  }

  function handleSetPrimary(locationId: string): void {
    startLocationTransition(async () => {
      const result = await setPrimaryLocation({ locationId });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success("Lokasi utama diperbarui.");
      router.refresh();
    });
  }

  function handleDeleteLocation(locationId: string): void {
    startLocationTransition(async () => {
      const result = await deleteLocation({ locationId });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success("Lokasi dihapus.");
      router.refresh();
    });
  }

  const quotaPct =
    aiQuota.dailyLimit > 0 ? Math.round((aiQuota.remaining / aiQuota.dailyLimit) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Deep-Forest Account Identity Banner */}
      <header className="rounded-2xl bg-[#014F2F] text-[#FEFEFE] p-6 flex flex-wrap items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold tracking-[-0.02em]">
              {profile.fullName || email}
            </h1>
            {profile.verificationStatus === "verified" ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#65AF3E]/25 px-2.5 py-0.5 text-xs font-semibold text-[#D6EBD9]">
                <BadgeCheck size={14} className="text-[#8FD16A]" aria-hidden="true" />
                Terverifikasi
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#D48C2A]/25 px-2.5 py-0.5 text-xs font-semibold text-[#FDF8EE]">
                <Clock size={14} className="text-[#EAB354]" aria-hidden="true" />
                Menunggu Verifikasi
              </span>
            )}
          </div>
          <p className="text-xs text-[#D6EBD9]/85 font-mono">{email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {profile.role === "farmer" ? (
            <div className="min-w-[190px] rounded-xl bg-[#0B6B3A] px-4 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#D6EBD9]">
                <span>
                  Kuota AI Hari Ini
                  {aiQuota.activePlan ? ` · ${AI_PLANS[aiQuota.activePlan].label}` : ""}
                </span>
                <span className="font-mono font-bold text-[#FEFEFE] tabular-nums">
                  {aiQuota.remaining}/{aiQuota.dailyLimit}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#072E1B]/50 overflow-hidden">
                <div
                  className="h-full bg-[#8FD16A] transition-all"
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
              <Link
                href={APP_ROUTES.AI_PLANS}
                className="inline-block text-[11px] font-semibold text-[#8FD16A] hover:underline"
              >
                Upgrade paket
              </Link>
            </div>
          ) : null}

          <form action={signOut}>
            <Button
              type="submit"
              variant="secondaryDark"
              size="sm"
              leadingIcon={<LogOut size={15} aria-hidden="true" />}
            >
              Keluar
            </Button>
          </form>
        </div>
      </header>

      {/* Two-Column Hairline Forms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-5 sm:p-6 space-y-4"
        >
          <div className="pb-3 border-b border-[#C4DEC9]/70">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#014F2F]">
              01 · Identitas Akun
            </p>
          </div>

          <FormField id="profile-fullname" label="Nama lengkap" required>
            <input
              id="profile-fullname"
              type="text"
              required
              disabled={isProfilePending}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className={FORM_INPUT_CLASS}
            />
          </FormField>

          {profile.role === "farmer" ? (
            <FormField
              id="profile-group"
              label="Kelompok tani / nama lapak"
              hint="Ditampilkan pada marker lokasi Anda di peta."
            >
              <input
                id="profile-group"
                type="text"
                disabled={isProfilePending}
                value={farmerGroup}
                onChange={(event) => setFarmerGroup(event.target.value)}
                placeholder="Contoh: Gapoktan Merbabu Segar"
                className={FORM_INPUT_CLASS}
              />
            </FormField>
          ) : null}

          {profile.role === "buyer" ? (
            <FormField
              id="profile-segment"
              label="Segmen pembeli"
              hint="Otomatis menyaring grade yang relevan saat membuka /sintas/peta."
            >
              <BuyerSegmentSelector
                id="profile-segment"
                value={buyerSegment}
                onChange={setBuyerSegment}
                disabled={isProfilePending}
              />
            </FormField>
          ) : null}

          <div className="pt-1">
            <Button
              type="submit"
              variant="primary"
              disabled={isProfilePending}
              leadingIcon={
                isProfilePending ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                ) : undefined
              }
            >
              Simpan Profil
            </Button>
          </div>
        </form>

        <form
          onSubmit={handleSaveContact}
          className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-5 sm:p-6 space-y-4"
        >
          <div className="pb-3 border-b border-[#C4DEC9]/70 space-y-0.5">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#014F2F]">
              02 · Kontak Transaksi (Privat)
            </p>
            <p className="text-xs text-[#567564]">
              Hanya terbuka ke lawan transaksi setelah pesanan dikonfirmasi.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="contact-phone" label="Nomor HP">
              <input
                id="contact-phone"
                type="tel"
                disabled={isContactPending}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="081234567890"
                className={FORM_INPUT_CLASS}
              />
            </FormField>

            <FormField id="contact-wa" label="Nomor WhatsApp">
              <input
                id="contact-wa"
                type="tel"
                disabled={isContactPending}
                value={whatsappNumber}
                onChange={(event) => setWhatsappNumber(event.target.value)}
                placeholder="081234567890"
                className={FORM_INPUT_CLASS}
              />
            </FormField>
          </div>

          <FormField id="contact-notes" label="Catatan jam operasional / pengambilan">
            <input
              id="contact-notes"
              type="text"
              disabled={isContactPending}
              value={contactNotes}
              onChange={(event) => setContactNotes(event.target.value)}
              placeholder="Contoh: Ambil di lapak mulai pukul 06.00–14.00 WIB"
              className={FORM_INPUT_CLASS}
            />
          </FormField>

          <div className="pt-1">
            <Button
              type="submit"
              variant="primary"
              disabled={isContactPending}
              leadingIcon={
                isContactPending ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                ) : undefined
              }
            >
              Simpan Kontak
            </Button>
          </div>
        </form>
      </div>

      {/* Farmer Bank Account & QRIS Payout Settings */}
      {profile.role === "farmer" ? (
        <form
          id="payout-settings"
          onSubmit={handleSavePayout}
          className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#C4DEC9]/70">
            <div className="space-y-0.5">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#014F2F]">
                03 · Rekening Bank & QRIS Pembayaran Petani
              </p>
              <p className="text-xs text-[#567564]">
                Ditampilkan kepada pembeli saat fase pembayaran Manual Pilot. Wajib diisi minimal
                nomor rekening atau gambar QRIS agar dapat memposting lot sayur.
              </p>
            </div>

            {hasPayoutReady ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#C4DEC9] bg-[#EBF4EC] px-2.5 py-1 text-xs font-semibold text-[#014F2F]">
                <BadgeCheck size={14} className="text-[#65AF3E]" aria-hidden="true" />
                <span>Siap Terima Pembayaran</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                <AlertTriangle size={14} className="text-amber-600" aria-hidden="true" />
                <span>Wajib Diisi Sebelum Posting Lot</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField id="payout-bank-name" label="Nama Bank / E-Wallet">
                  <input
                    id="payout-bank-name"
                    type="text"
                    disabled={isPayoutPending}
                    value={bankName}
                    onChange={(event) => setBankName(event.target.value)}
                    placeholder="Contoh: BRI, BCA, Bank Jateng"
                    className={FORM_INPUT_CLASS}
                  />
                </FormField>

                <FormField id="payout-account-number" label="Nomor Rekening">
                  <input
                    id="payout-account-number"
                    type="text"
                    inputMode="numeric"
                    disabled={isPayoutPending}
                    value={bankAccountNumber}
                    onChange={(event) => setBankAccountNumber(event.target.value)}
                    placeholder="Contoh: 008301024891502"
                    className={FORM_INPUT_CLASS}
                  />
                </FormField>
              </div>

              <FormField id="payout-account-holder" label="Nama Pemilik Rekening">
                <input
                  id="payout-account-holder"
                  type="text"
                  disabled={isPayoutPending}
                  value={bankAccountHolder}
                  onChange={(event) => setBankAccountHolder(event.target.value)}
                  placeholder="Nama sesuai buku tabungan / rekening"
                  className={FORM_INPUT_CLASS}
                />
              </FormField>

              <div className="pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isPayoutPending}
                  leadingIcon={
                    isPayoutPending ? (
                      <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Landmark size={15} aria-hidden="true" />
                    )
                  }
                >
                  Simpan Rekening & QRIS
                </Button>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/40 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#072E1B]">
                  <QrCode size={15} className="text-[#014F2F]" aria-hidden="true" />
                  <span>Gambar QRIS Petani</span>
                </span>
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#014F2F]/25 bg-[#FEFEFE] px-2.5 py-1 text-[11px] font-semibold text-[#014F2F] hover:bg-[#EBF4EC] cursor-pointer transition-colors">
                  <Upload size={12} aria-hidden="true" />
                  <span>{localQrisPreview ? "Ganti QRIS" : "Unggah QRIS"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={isPayoutPending}
                    onChange={handleQrisFileChange}
                    className="sr-only"
                  />
                </label>
              </div>

              {localQrisPreview ? (
                <div className="relative mx-auto w-44 aspect-[4/5] overflow-hidden rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={localQrisPreview}
                    alt="Pratinjau QRIS petani"
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#C4DEC9] bg-[#FEFEFE] p-6 text-center space-y-1.5">
                  <QrCode size={28} className="mx-auto text-[#567564]" aria-hidden="true" />
                  <p className="text-xs font-semibold text-[#072E1B]">Belum ada gambar QRIS</p>
                  <p className="text-[11px] text-[#567564]">
                    Unggah foto/PNG QRIS lapak Anda (maks. 5 MB) agar pembeli dapat scan langsung.
                  </p>
                </div>
              )}
            </div>
          </div>
        </form>
      ) : null}

      {/* Map Marker Locations Section */}
      <section className="rounded-2xl border border-[#C4DEC9] bg-[#FEFEFE] p-5 sm:p-6 space-y-6">
        <div className="pb-3 border-b border-[#C4DEC9]/70 space-y-0.5">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#014F2F]">
            {profile.role === "farmer" ? "04 · Titik Lokasi di Peta" : "03 · Titik Lokasi di Peta"}
          </p>
          <p className="text-xs text-[#567564]">
            {profile.role === "farmer"
              ? "Titik lapak atau lahan yang tampil sebagai marker penjual di peta SINTAS."
              : "Simpan lokasi usaha Anda untuk menghitung jarak ke penjual sayur."}
          </p>
        </div>

        {locations.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {locations.map((loc) => (
              <div
                key={loc.id}
                className="rounded-xl border border-[#C4DEC9] bg-[#EBF4EC]/35 p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <MapPin size={15} className="text-[#014F2F] shrink-0" aria-hidden="true" />
                    <p className="font-semibold text-sm text-[#072E1B] truncate">{loc.label}</p>
                    {loc.isPrimary ? (
                      <span className="rounded-md bg-[#014F2F] text-[#FEFEFE] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase">
                        Utama
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[#355242]">
                    {[loc.district, loc.regency].filter(Boolean).join(", ")}
                  </p>
                  {loc.addressNote ? (
                    <p className="text-xs text-[#567564]">{loc.addressNote}</p>
                  ) : null}
                  <p className="font-mono text-[11px] text-[#567564] tabular-nums">
                    {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {!loc.isPrimary ? (
                    <button
                      type="button"
                      disabled={isLocationPending}
                      onClick={() => handleSetPrimary(loc.id)}
                      aria-label="Jadikan lokasi utama"
                      title="Jadikan lokasi utama"
                      className="size-8 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] inline-flex items-center justify-center text-[#014F2F] hover:bg-[#EBF4EC] cursor-pointer"
                    >
                      <Star size={14} aria-hidden="true" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={isLocationPending}
                    onClick={() => handleDeleteLocation(loc.id)}
                    aria-label="Hapus lokasi"
                    title="Hapus lokasi"
                    className="size-8 rounded-lg border border-red-200 bg-[#FEFEFE] inline-flex items-center justify-center text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#567564] rounded-lg border border-dashed border-[#C4DEC9] bg-[#EBF4EC]/25 px-4 py-3">
            Belum ada titik lokasi tersimpan. Pilih titik pertama Anda pada peta di bawah.
          </p>
        )}

        <form onSubmit={handleAddLocation} className="pt-4 border-t border-[#C4DEC9]/70 space-y-4">
          <h3 className="text-sm font-bold text-[#072E1B]">Tambah Titik Lokasi Baru</h3>

          <LocationPicker value={locCoords} onChange={setLocCoords} />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField id="loc-label" label="Nama lokasi / lapak" required>
              <input
                id="loc-label"
                type="text"
                required
                disabled={isLocationPending}
                value={locLabel}
                onChange={(event) => setLocLabel(event.target.value)}
                placeholder="Contoh: Lapak Bandungan"
                className={FORM_INPUT_CLASS}
              />
            </FormField>

            <FormField id="loc-regency" label="Kabupaten / Kota" required>
              <input
                id="loc-regency"
                type="text"
                required
                disabled={isLocationPending}
                value={locRegency}
                onChange={(event) => setLocRegency(event.target.value)}
                placeholder="Kota Semarang"
                className={FORM_INPUT_CLASS}
              />
            </FormField>

            <FormField id="loc-district" label="Kecamatan">
              <input
                id="loc-district"
                type="text"
                disabled={isLocationPending}
                value={locDistrict}
                onChange={(event) => setLocDistrict(event.target.value)}
                placeholder="Contoh: Getasan"
                className={FORM_INPUT_CLASS}
              />
            </FormField>
          </div>

          <FormField id="loc-note" label="Patokan arah (opsional)">
            <input
              id="loc-note"
              type="text"
              disabled={isLocationPending}
              value={locAddressNote}
              onChange={(event) => setLocAddressNote(event.target.value)}
              placeholder="Contoh: Sebelah balai desa, akses masuk mobil pick-up"
              className={FORM_INPUT_CLASS}
            />
          </FormField>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#072E1B] cursor-pointer">
            <input
              type="checkbox"
              checked={locIsPrimary}
              onChange={(event) => setLocIsPrimary(event.target.checked)}
              className="size-4 rounded border-[#C4DEC9] accent-[#014F2F]"
            />
            <span>Jadikan sebagai titik lokasi utama</span>
          </label>

          <div>
            <Button
              type="submit"
              variant="primary"
              disabled={isLocationPending}
              leadingIcon={
                isLocationPending ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Plus size={16} aria-hidden="true" />
                )
              }
            >
              Simpan Titik Lokasi
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
