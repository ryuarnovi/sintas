/**
 * @file AiPlanCheckoutButton Component - Starts 30-day AI plan checkout with accessible contrast, active-plan state, and smooth feedback.
 */

"use client";

import { ArrowRight, Loader2, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { startAiPlanCheckout } from "@/actions/aiPlans";
import type { AiPlanId } from "@/constants/aiPlans";
import { cn } from "@/lib/utils";

export interface AiPlanCheckoutButtonProps {
  readonly planId: AiPlanId;
  readonly label: string;
  readonly highlighted: boolean;
  readonly isCurrentPlan?: boolean;
}

export function AiPlanCheckoutButton({
  planId,
  label,
  highlighted,
  isCurrentPlan = false,
}: AiPlanCheckoutButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleClick(): void {
    startTransition(async () => {
      const result = await startAiPlanCheckout(planId);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      if (result.data.paymentUrl) {
        window.location.assign(result.data.paymentUrl);
        return;
      }
      toast.success(`Paket ${label} aktif. Kuota harian Anda sudah bertambah.`);
      router.refresh();
    });
  }

  const idleLabel = isCurrentPlan ? `Perpanjang ${label}` : `Pilih Paket ${label}`;

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={handleClick}
      className={cn(
        "group inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold tracking-[-0.01em] transition-all duration-200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 active:scale-[0.99]",
        highlighted
          ? "bg-[#65AF3E] text-[#072E1B] shadow-[0_10px_24px_-8px_rgba(101,175,62,0.55)] hover:bg-[#76C250] focus-visible:ring-[#FEFEFE] focus-visible:ring-offset-[#072E1B]"
          : isCurrentPlan
            ? "border border-[#014F2F] bg-[#EBF4EC] text-[#014F2F] hover:bg-[#DCECE0] focus-visible:ring-[#014F2F] focus-visible:ring-offset-[#FEFEFE]"
            : "bg-[#014F2F] text-[#FEFEFE] shadow-[0_8px_20px_-6px_rgba(1,79,47,0.35)] hover:bg-[#072E1B] focus-visible:ring-[#65AF3E] focus-visible:ring-offset-[#FEFEFE]",
      )}
    >
      {isPending ? (
        <Loader2 size={16} className="animate-spin shrink-0" aria-hidden="true" />
      ) : isCurrentPlan ? (
        <RefreshCw size={15} className="shrink-0" aria-hidden="true" />
      ) : null}
      <span>{isPending ? "Memproses..." : idleLabel}</span>
      {!isPending && !isCurrentPlan ? (
        <ArrowRight
          size={15}
          aria-hidden="true"
          className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
        />
      ) : null}
    </button>
  );
}
