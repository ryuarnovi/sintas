/**
 * @file OrderProgressStepper Component - Full-width connected circular progress tracker displaying the current order stage dynamically for Pickup vs Farmer Delivery.
 */

import {
  Ban,
  Camera,
  Check,
  ClipboardCheck,
  CreditCard,
  Eye,
  Store,
  Truck,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { DeliveryMethod, OrderStatus, PaymentStatus } from "@/types/domain";

export interface OrderProgressStepperProps {
  readonly status: OrderStatus;
  readonly deliveryMethod: DeliveryMethod;
  readonly paymentStatus?: PaymentStatus | null;
}

interface ProgressNode {
  readonly step: 1 | 2 | 3 | 4 | 5;
  readonly label: string;
  readonly subLabel: string;
  readonly icon: LucideIcon;
}

function resolveActiveStep(status: OrderStatus): 1 | 2 | 3 | 4 | 5 {
  switch (status) {
    case "pending_farmer":
      return 1;
    case "awaiting_buyer_photo_confirm":
      return 2;
    case "pending_payment":
      return 3;
    case "paid":
      return 4;
    case "accepted":
    case "rejected":
      return 5;
    case "cancelled":
      return 1;
  }
}

export function OrderProgressStepper({
  status,
  deliveryMethod,
  paymentStatus = null,
}: OrderProgressStepperProps) {
  const isDelivery = deliveryMethod === "farmer_delivery";
  const isCancelled = status === "cancelled";
  const isRejected = status === "rejected";
  const isCompleted = status === "accepted";
  const activeStep = resolveActiveStep(status);

  const steps: readonly ProgressNode[] = [
    {
      step: 1,
      label: "Foto Terbaru",
      subLabel: "Konfirmasi petani",
      icon: Camera,
    },
    {
      step: 2,
      label: "Tinjau Foto",
      subLabel: isDelivery ? "Cek foto & ongkir" : "Konfirmasi pembeli",
      icon: Eye,
    },
    {
      step: 3,
      label: "Pembayaran",
      subLabel:
        status === "pending_payment" && paymentStatus === "pending"
          ? "Verifikasi bukti TF"
          : "Transfer & lunas",
      icon: CreditCard,
    },
    {
      step: 4,
      label: isDelivery ? "Diantar Petani" : "Siap Diambil",
      subLabel: isDelivery ? "Dalam pengantaran" : "Ambil di lapak",
      icon: isDelivery ? Truck : Store,
    },
    {
      step: 5,
      label: "Selesai",
      subLabel: isRejected ? "Ditolak saat inspeksi" : "Inspeksi & terima",
      icon: ClipboardCheck,
    },
  ];

  const activeNode = steps.find((node) => node.step === activeStep) ?? steps[0];

  return (
    <div className="rounded-2xl border border-[#C4DEC9] bg-[#F7FAF7] px-4 py-4 sm:px-6 sm:py-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#4A6857]">
            Progres Pesanan
          </span>
          {!isCancelled ? (
            <span className="inline-flex items-center rounded-md border border-[#C4DEC9] bg-[#FEFEFE] px-2 py-0.5 font-mono text-[10px] font-bold text-[#014F2F]">
              Tahap {activeStep}/5 · {activeNode.label}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 font-mono text-[10px] font-bold text-red-700">
              <Ban size={11} aria-hidden="true" />
              <span>Pesanan Dibatalkan</span>
            </span>
          )}
        </div>

        <span className="text-xs font-medium text-[#355242]">
          {isCancelled
            ? "Stok telah dikembalikan ke lot panen"
            : isCompleted
              ? "Transaksi selesai dan diterima sesuai grade"
              : isRejected
                ? "Barang ditolak saat inspeksi serah terima"
                : status === "paid"
                  ? isDelivery
                    ? "Pembayaran lunas · Sayur sedang diantar ke alamat tujuan"
                    : "Pembayaran lunas · Sayur siap diambil di lokasi petani"
                  : status === "pending_payment" && paymentStatus === "pending"
                    ? "Bukti transfer dikirim · Menunggu verifikasi petani"
                    : activeNode.subLabel}
        </span>
      </div>

      {/* Connected Circular Stepper */}
      <ol aria-label="Tahapan progres pesanan" className="grid grid-cols-5 gap-1 sm:gap-2">
        {steps.map((node, index) => {
          const Icon = node.icon;
          const isDone =
            !isCancelled && (node.step < activeStep || (node.step === 5 && isCompleted));
          const isCurrent = !isCancelled && node.step === activeStep && !isCompleted && !isRejected;
          const isFailedNode = isRejected && node.step === 5;
          const isLast = index === steps.length - 1;
          const isConnectorFilled = !isCancelled && node.step < activeStep;

          return (
            <li key={node.step} className="relative flex flex-col items-center text-center">
              {/* Connecting Track Line to Next Circle */}
              {!isLast ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-4 sm:top-4.5 left-1/2 w-full h-[2.5px] -translate-y-1/2 rounded-full transition-colors",
                    isConnectorFilled ? "bg-[#65AF3E]" : "bg-[#DCECE0]",
                  )}
                />
              ) : null}

              {/* Circular Step Indicator */}
              <span
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "relative z-10 inline-flex size-8 sm:size-9 items-center justify-center rounded-full border-2 transition-all",
                  isFailedNode
                    ? "border-red-600 bg-red-600 text-[#FEFEFE] ring-4 ring-red-100"
                    : isDone
                      ? "border-[#65AF3E] bg-[#65AF3E] text-[#FEFEFE]"
                      : isCurrent
                        ? "border-[#014F2F] bg-[#014F2F] text-[#FEFEFE] ring-4 ring-[#65AF3E]/25 shadow-sm"
                        : "border-[#C4DEC9] bg-[#FEFEFE] text-[#6D8577]",
                )}
              >
                {isFailedNode ? (
                  <X size={15} strokeWidth={2.5} aria-hidden="true" />
                ) : isDone ? (
                  <Check size={15} strokeWidth={2.75} aria-hidden="true" />
                ) : (
                  <Icon size={15} aria-hidden="true" />
                )}
              </span>

              {/* Label & Sublabel */}
              <span
                className={cn(
                  "mt-2 text-[11px] sm:text-xs leading-tight px-0.5",
                  isFailedNode
                    ? "font-bold text-red-700"
                    : isCurrent
                      ? "font-bold text-[#014F2F]"
                      : isDone
                        ? "font-semibold text-[#072E1B]"
                        : "font-medium text-[#6D8577]",
                )}
              >
                {node.label}
              </span>
              <span className="hidden sm:block mt-0.5 text-[10px] leading-tight text-[#567564]">
                {node.subLabel}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
