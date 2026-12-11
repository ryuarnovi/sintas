/**
 * @file FarmerOrderActions Component - Inline accept/reject controls for incoming buyer orders awaiting farmer confirmation.
 */

"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { farmerRespondOrder } from "@/actions/orders";
import { Button } from "@/components/ui/Button";

export interface FarmerOrderActionsProps {
  readonly orderId: string;
  readonly orderCode: string;
}

export function FarmerOrderActions({ orderId, orderCode }: FarmerOrderActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleRespond(decision: "accept" | "reject"): void {
    startTransition(async () => {
      const result = await farmerRespondOrder({ orderId, decision });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      if (decision === "accept") {
        toast.success(`Pesanan ${orderCode} diterima.`);
      } else {
        toast.info(`Pesanan ${orderCode} ditolak dan stok dikembalikan ke lot.`);
      }
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-2 shrink-0">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={isPending}
        onClick={() => handleRespond("reject")}
        leadingIcon={
          isPending ? (
            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          ) : (
            <X size={14} aria-hidden="true" />
          )
        }
      >
        Tolak
      </Button>
      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={isPending}
        onClick={() => handleRespond("accept")}
        leadingIcon={
          isPending ? (
            <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          ) : (
            <Check size={14} aria-hidden="true" />
          )
        }
      >
        Terima
      </Button>
    </div>
  );
}
