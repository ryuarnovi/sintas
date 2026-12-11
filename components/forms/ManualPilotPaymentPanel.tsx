/**
 * @file ManualPilotPaymentPanel Component - Displays farmer bank account & QRIS details and handles buyer transfer proof upload in Manual Pilot mode.
 */

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  ImagePlus,
  Landmark,
  Loader2,
  QrCode,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { submitManualPaymentProof } from "@/actions/orders";
import { Button } from "@/components/ui/Button";
import { formatRupiah } from "@/lib/format";

export interface FarmerPayoutInfo {
  readonly bankName: string | null;
  readonly bankAccountNumber: string | null;
  readonly bankAccountHolder: string | null;
  readonly qrisUrl: string | null;
}

export interface ManualPilotPaymentPanelProps {
  readonly orderId: string;
  readonly orderCode: string;
  readonly totalAmount: number;
  readonly farmerPayout: FarmerPayoutInfo | null;
}

export function ManualPilotPaymentPanel({
  orderId,
  orderCode,
  totalAmount,
  farmerPayout,
}: ManualPilotPaymentPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [proofNote, setProofNote] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleCopyAccount(): void {
    if (!farmerPayout?.bankAccountNumber) return;
    void navigator.clipboard?.writeText(farmerPayout.bankAccountNumber).then(() => {
      setCopiedAccount(true);
      toast.success("Nomor rekening disalin.");
      window.setTimeout(() => setCopiedAccount(false), 2000);
    });
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0] ?? null;
    setErrorMessage(null);
    setProofFile(file);
    if (file) {
      setProofPreview(URL.createObjectURL(file));
    } else {
      setProofPreview(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setErrorMessage(null);

    if (!proofFile) {
      setErrorMessage("Unggah foto atau screenshot bukti transfer terlebih dahulu.");
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.set("orderId", orderId);
      formData.set("proofFile", proofFile);
      formData.set("proofNote", proofNote);

      const result = await submitManualPaymentProof(formData);
      if (!result.ok) {
        setErrorMessage(result.error.message);
        toast.error(result.error.message);
        return;
      }

      toast.success(`Bukti transfer ${orderCode} terkirim! Status pembayaran pending menunggu verifikasi petani.`);
      router.refresh();
    });
  }

  const hasBank = Boolean(farmerPayout?.bankAccountNumber);
  const hasQris = Boolean(farmerPayout?.qrisUrl);

  return (
    <div className="rounded-2xl border border-[#014F2F]/25 bg-[#EBF4EC]/40 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#C4DEC9]">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#014F2F]">
            Pembayaran Manual Pilot · Transfer Langsung ke Petani
          </p>
          <p className="text-xs text-[#355242] mt-0.5">
            Transfer sesuai nominal ke rekening atau QRIS petani di bawah, lalu unggah bukti transfer.
          </p>
        </div>
        <div className="rounded-xl bg-[#014F2F] px-3 py-1.5 text-right text-[#FEFEFE]">
          <p className="text-[10px] text-[#D6EBD9]">Total Transfer</p>
          <p className="font-mono text-sm font-bold tabular-nums">{formatRupiah(totalAmount)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {/* Bank & QRIS Details */}
        <div className="md:col-span-6 space-y-3">
          {hasBank ? (
            <div className="rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#014F2F]">
                <Landmark size={14} aria-hidden="true" />
                <span>Rekening Bank Petani</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#355242]">
                    {farmerPayout?.bankName || "Transfer Bank"}
                  </p>
                  <p className="font-mono text-base font-bold text-[#072E1B] tracking-wide">
                    {farmerPayout?.bankAccountNumber}
                  </p>
                  {farmerPayout?.bankAccountHolder ? (
                    <p className="text-[11px] text-[#567564]">
                      a.n. {farmerPayout.bankAccountHolder}
                    </p>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={handleCopyAccount}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#C4DEC9] bg-[#EBF4EC]/70 px-2.5 py-1.5 text-[11px] font-semibold text-[#014F2F] hover:bg-[#DCECE0] cursor-pointer transition-colors shrink-0"
                >
                  {copiedAccount ? (
                    <>
                      <Check size={12} className="text-[#65AF3E]" aria-hidden="true" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} aria-hidden="true" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : null}

          {hasQris && farmerPayout?.qrisUrl ? (
            <div className="rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#014F2F]">
                  <QrCode size={14} aria-hidden="true" />
                  <span>Scan QRIS Petani</span>
                </span>
                <a
                  href={farmerPayout.qrisUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#014F2F] hover:underline"
                >
                  <span>Perbesar</span>
                  <ExternalLink size={11} aria-hidden="true" />
                </a>
              </div>

              <div className="mx-auto w-44 aspect-[4/5] overflow-hidden rounded-xl border border-[#DCECE0] bg-[#FEFEFE] p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={farmerPayout.qrisUrl}
                  alt="QRIS Pembayaran Petani"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
          ) : null}

          {!hasBank && !hasQris ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              Petani belum melengkapi nomor rekening atau QRIS. Hubungi petani lewat WhatsApp di
              atas untuk konfirmasi tujuan transfer.
            </div>
          ) : null}
        </div>

        {/* Upload Transfer Proof Form */}
        <form
          onSubmit={handleSubmit}
          className="md:col-span-6 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] p-4 space-y-3"
        >
          <p className="text-xs font-bold text-[#072E1B]">Unggah Bukti Transfer</p>

          {errorMessage ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
            >
              {errorMessage}
            </div>
          ) : null}

          <label className="block rounded-xl border border-dashed border-[#C4DEC9] bg-[#EBF4EC]/35 p-3.5 text-center hover:border-[#014F2F] hover:bg-[#EBF4EC]/60 transition-colors cursor-pointer">
            {proofPreview ? (
              <div className="space-y-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={proofPreview}
                  alt="Pratinjau bukti transfer"
                  className="mx-auto max-h-40 rounded-lg object-contain border border-[#C4DEC9]"
                />
                <span className="inline-block text-[11px] font-semibold text-[#014F2F]">
                  Klik untuk ganti foto bukti transfer
                </span>
              </div>
            ) : (
              <div className="space-y-1.5 py-2">
                <ImagePlus size={22} className="mx-auto text-[#014F2F]" aria-hidden="true" />
                <p className="text-xs font-semibold text-[#072E1B]">
                  Pilih foto / screenshot bukti TF
                </p>
                <p className="text-[11px] text-[#567564]">Format JPG, PNG, WEBP · maks. 5 MB</p>
              </div>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={isPending}
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          <input
            type="text"
            disabled={isPending}
            value={proofNote}
            onChange={(event) => setProofNote(event.target.value)}
            placeholder="Catatan opsional (mis. Transfer dari BCA a.n. Budi)"
            className="h-9.5 w-full rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] px-3 text-xs text-[#072E1B] placeholder:text-[#6D8577] focus:border-[#014F2F] focus:outline-none"
          />

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={isPending || !proofFile}
            className="w-full"
            leadingIcon={
              isPending ? (
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
              ) : (
                <Send size={14} aria-hidden="true" />
              )
            }
          >
            {isPending ? "Mengunggah Bukti..." : "Kirim Bukti Transfer"}
          </Button>
        </form>
      </div>
    </div>
  );
}
