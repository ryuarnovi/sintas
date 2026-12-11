/**
 * @file RegisterForm Component - Client sign-up form with farmer/buyer role selection, buyer segment preset, and confirmation feedback.
 */

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { ArrowRight, CircleCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { signUpWithProfile } from "@/actions/auth";
import { BuyerSegmentSelector } from "@/components/forms/BuyerSegmentSelector";
import { FORM_INPUT_CLASS, FormField } from "@/components/forms/FormField";
import { RoleSelector, type SelectableRole } from "@/components/forms/RoleSelector";
import { Button } from "@/components/ui/Button";
import { PUBLIC_ROUTES } from "@/constants/routes";
import type { BuyerSegmentId } from "@/types/domain";

export function RegisterForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [role, setRole] = useState<SelectableRole>("farmer");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [farmerGroup, setFarmerGroup] = useState("");
  const [buyerSegment, setBuyerSegment] = useState<BuyerSegmentId | "">("");
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Readonly<Record<string, readonly string[]>>>({});
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await signUpWithProfile({
        fullName,
        email,
        password,
        role,
        phone: phone || undefined,
        farmerGroup: role === "farmer" ? farmerGroup || undefined : undefined,
        buyerSegment: role === "buyer" && buyerSegment !== "" ? buyerSegment : undefined,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        return;
      }

      if (result.data.needsEmailConfirmation) {
        setNeedsEmailConfirm(true);
        toast.success("Pendaftaran berhasil! Periksa email Anda untuk konfirmasi.");
        return;
      }

      toast.success("Akun berhasil dibuat!");
      router.push(result.data.redirectTo);
      router.refresh();
    });
  }

  if (needsEmailConfirm) {
    return (
      <div className="rounded-2xl border border-[#2E9E5B]/30 bg-[#F4F8EE] p-5 text-center space-y-3">
        <div className="mx-auto size-11 rounded-full bg-[#2E9E5B]/15 text-[#1F7A47] inline-flex items-center justify-center">
          <CircleCheck size={24} aria-hidden="true" />
        </div>
        <h2 className="font-display text-lg font-semibold text-[#014F2F]">
          Periksa Email Anda
        </h2>
        <p className="text-xs leading-relaxed text-[#5F6F67]">
          Kami sudah mengirim tautan konfirmasi ke <strong className="text-[#014F2F]">{email}</strong>.
          Klik tautan tersebut untuk mengaktifkan akun dan masuk ke SINTAS.
        </p>
        <Link
          href={PUBLIC_ROUTES.LOGIN}
          className="inline-block text-xs font-semibold text-[#014F2F] underline underline-offset-4"
        >
          Kembali ke halaman masuk
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {formError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
        >
          {formError}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-[#014F2F]">
          Daftar sebagai <span className="text-[#9A6510]">*</span>
        </span>
        <RoleSelector value={role} onChange={setRole} disabled={isPending} />
      </div>

      <FormField
        id="reg-fullname"
        label="Nama lengkap"
        required
        error={fieldErrors.fullName?.[0]}
      >
        <input
          id="reg-fullname"
          type="text"
          autoComplete="name"
          required
          disabled={isPending}
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          placeholder={role === "farmer" ? "Contoh: Pak Suroto" : "Contoh: Dapur MBG Banyumanik"}
          className={FORM_INPUT_CLASS}
        />
      </FormField>

      {role === "farmer" ? (
        <FormField
          id="reg-group"
          label="Kelompok tani / nama lapak"
          hint="Opsional, membantu pembeli mengenali sumber panen Anda."
          error={fieldErrors.farmerGroup?.[0]}
        >
          <input
            id="reg-group"
            type="text"
            disabled={isPending}
            value={farmerGroup}
            onChange={(event) => setFarmerGroup(event.target.value)}
            placeholder="Contoh: Gapoktan Merbabu Segar"
            className={FORM_INPUT_CLASS}
          />
        </FormField>
      ) : (
        <FormField
          id="reg-segment"
          label="Segmen pembeli"
          hint="Dipakai sebagai filter grade otomatis di peta."
          error={fieldErrors.buyerSegment?.[0]}
        >
          <BuyerSegmentSelector
            id="reg-segment"
            value={buyerSegment}
            onChange={setBuyerSegment}
            disabled={isPending}
          />
        </FormField>
      )}

      <FormField
        id="reg-email"
        label="Email"
        required
        error={fieldErrors.email?.[0]}
      >
        <input
          id="reg-email"
          type="email"
          autoComplete="email"
          required
          disabled={isPending}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="nama@contoh.com"
          className={FORM_INPUT_CLASS}
        />
      </FormField>

      <FormField
        id="reg-phone"
        label="Nomor HP / WhatsApp"
        hint="Hanya dibuka ke lawan transaksi setelah pesanan dikonfirmasi."
        error={fieldErrors.phone?.[0]}
      >
        <input
          id="reg-phone"
          type="tel"
          autoComplete="tel"
          disabled={isPending}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="081234567890"
          className={FORM_INPUT_CLASS}
        />
      </FormField>

      <FormField
        id="reg-password"
        label="Kata sandi"
        required
        error={fieldErrors.password?.[0]}
      >
        <input
          id="reg-password"
          type="password"
          autoComplete="new-password"
          required
          disabled={isPending}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Minimal 8 karakter"
          className={FORM_INPUT_CLASS}
        />
      </FormField>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        disabled={isPending}
        className="w-full"
        trailingIcon={
          isPending ? (
            <Loader2 size={18} className="animate-spin" aria-hidden="true" />
          ) : (
            <ArrowRight size={18} aria-hidden="true" />
          )
        }
      >
        {isPending ? "Mendaftarkan..." : "Buat Akun SINTAS"}
      </Button>

      <p className="text-center text-xs text-[#5F6F67] pt-1">
        Sudah punya akun?{" "}
        <Link
          href={PUBLIC_ROUTES.LOGIN}
          className="font-semibold text-[#014F2F] underline underline-offset-4 hover:text-[#2E9E5B]"
        >
          Masuk di sini
        </Link>
      </p>
    </form>
  );
}
