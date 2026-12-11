/**
 * @file LoginForm Component - Client form handling email/password sign-in via Server Action with field-level validation feedback.
 */

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { signInWithPassword } from "@/actions/auth";
import { FORM_INPUT_CLASS, FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/Button";
import { PUBLIC_ROUTES } from "@/constants/routes";

export interface LoginFormProps {
  readonly nextPath?: string;
  readonly callbackError?: boolean;
}

export function LoginForm({ nextPath, callbackError = false }: LoginFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(
    callbackError ? "Tautan konfirmasi tidak valid atau kedaluwarsa. Silakan masuk kembali." : null,
  );
  const [fieldErrors, setFieldErrors] = useState<Readonly<Record<string, readonly string[]>>>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await signInWithPassword({ email, password, next: nextPath });
      if (!result.ok) {
        setFormError(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        return;
      }

      toast.success("Berhasil masuk ke SINTAS.");
      router.push(result.data.redirectTo);
      router.refresh();
    });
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

      <FormField
        id="login-email"
        label="Email"
        required
        error={fieldErrors.email?.[0]}
      >
        <input
          id="login-email"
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
        id="login-password"
        label="Kata sandi"
        required
        error={fieldErrors.password?.[0]}
      >
        <div className="relative">
          <input
            id="login-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            disabled={isPending}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Minimal 8 karakter"
            className={`${FORM_INPUT_CLASS} pr-10`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex size-7 items-center justify-center rounded-md text-[#4A6857] hover:text-[#014F2F] hover:bg-[#EBF4EC] transition-colors cursor-pointer"
          >
            {showPassword ? (
              <EyeOff size={16} aria-hidden="true" />
            ) : (
              <Eye size={16} aria-hidden="true" />
            )}
          </button>
        </div>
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
        {isPending ? "Memproses..." : "Masuk ke SINTAS"}
      </Button>

      <p className="text-center text-xs text-[#5F6F67] pt-1">
        Belum punya akun?{" "}
        <Link
          href={PUBLIC_ROUTES.REGISTER}
          className="font-semibold text-[#014F2F] underline underline-offset-4 hover:text-[#2E9E5B]"
        >
          Daftar sekarang
        </Link>
      </p>
    </form>
  );
}
