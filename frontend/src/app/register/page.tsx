"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { useApp } from "@/context/AppContext";
import { ApiError, apiFetch } from "@/lib/api";
import type { AuthResponse } from "@/types";

function getSafeRedirect(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/account";
  }
  return raw;
}

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoadingAuth, loginWithToken } = useApp();

  const redirectTo = getSafeRedirect(searchParams.get("redirect"));

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoadingAuth && user) {
      router.replace(redirectTo);
    }
  }, [isLoadingAuth, user, router, redirectTo]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName || !trimmedEmail) {
      setError("Full name and email are required");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await apiFetch<AuthResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          full_name: trimmedName,
          email: trimmedEmail,
          phone: trimmedPhone || null,
          password,
        }),
      });
      await loginWithToken(res.token, res.user);
      toast.success("Account created. Welcome to GAZU");
      router.replace(redirectTo);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to create account right now";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F7F6F3] py-14 sm:py-20">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-md border border-[#E5E4E0] bg-white p-8 sm:p-10">
          <p className="text-[10px] font-medium tracking-[0.2em] text-[#666666] uppercase">
            JOIN GAZU
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-[0.14em] text-[#111111] uppercase">
            CREATE ACCOUNT
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#666666]">
            Save shipping addresses, track orders effortlessly, and manage
            15-day returns.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="reg-name"
                className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
              >
                FULL NAME
              </label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aarav Sharma"
                className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
              >
                EMAIL ADDRESS
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-phone"
                className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
              >
                PHONE (OPTIONAL)
              </label>
              <input
                id="reg-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
              >
                PASSWORD (MIN 6 CHARACTERS)
              </label>
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="h-11 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
              />
            </div>

            {error && (
              <p className="border border-[#B91C1C]/30 bg-[#F7F6F3] px-3 py-2 text-xs text-[#B91C1C]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-11 w-full cursor-pointer items-center justify-center rounded-none bg-[#111111] text-[11px] font-semibold tracking-[0.2em] text-white uppercase transition-colors hover:bg-[#262626] disabled:opacity-50"
            >
              {isSubmitting ? "CREATING ACCOUNT..." : "CREATE ACCOUNT"}
            </button>
          </form>

          <div className="mt-6 border-t border-[#E5E4E0] pt-5 text-center text-xs text-[#666666]">
            <span>Already have an account? </span>
            <Link
              href={
                redirectTo !== "/account"
                  ? `/login?redirect=${encodeURIComponent(redirectTo)}`
                  : "/login"
              }
              className="border-b border-[#111111] pb-0.5 font-semibold tracking-[0.12em] text-[#111111] uppercase hover:opacity-70"
            >
              SIGN IN
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-[#F7F6F3] py-14 sm:py-20">
          <div className="mx-auto max-w-md px-4">
            <Skeleton className="h-[480px] w-full rounded-none bg-[#EAE9E4]" />
          </div>
        </div>
      }
    >
      <RegisterContent />
    </Suspense>
  );
}
