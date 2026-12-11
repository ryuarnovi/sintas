/**
 * @file VerificationQueueActions Component - Client action controls for verifying or rejecting pending user accounts with optional audit note.
 */

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { verifyUserAccount } from "@/actions/admin";
import { Button } from "@/components/ui/Button";
import type { VerificationStatus } from "@/types/domain";

export interface VerificationQueueActionsProps {
  readonly profileId: string;
  readonly fullName: string;
  readonly currentStatus: VerificationStatus;
}

export function VerificationQueueActions({
  profileId,
  fullName,
  currentStatus,
}: VerificationQueueActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [note, setNote] = useState("");

  function handleDecision(status: "verified" | "rejected"): void {
    startTransition(async () => {
      const result = await verifyUserAccount({
        profileId,
        status,
        note: note.trim().length > 0 ? note.trim() : null,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.success(
        status === "verified"
          ? `Akun ${fullName} berhasil diverifikasi.`
          : `Akun ${fullName} ditandai ditolak.`,
      );
      setNote("");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="text"
        maxLength={300}
        disabled={isPending}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="Catatan audit (opsional)"
        aria-label={`Catatan verifikasi untuk ${fullName}`}
        className="h-9 w-full sm:w-48 rounded-lg border border-[#C4DEC9] bg-[#FEFEFE] px-2.5 text-xs text-[#072E1B] placeholder:text-[#567564]/70 focus-visible:outline-none focus-visible:border-[#014F2F]"
      />

      {currentStatus !== "rejected" ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={isPending}
          onClick={() => handleDecision("rejected")}
          leadingIcon={
            isPending ? (
              <Loader2 size={13} className="animate-spin" aria-hidden="true" />
            ) : (
              <X size={13} aria-hidden="true" />
            )
          }
        >
          Tolak
        </Button>
      ) : null}

      {currentStatus !== "verified" ? (
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={isPending}
          onClick={() => handleDecision("verified")}
          leadingIcon={
            isPending ? (
              <Loader2 size={13} className="animate-spin" aria-hidden="true" />
            ) : (
              <Check size={13} aria-hidden="true" />
            )
          }
        >
          Verifikasi
        </Button>
      ) : null}
    </div>
  );
}
