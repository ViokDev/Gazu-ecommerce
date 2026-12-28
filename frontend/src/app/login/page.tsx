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

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoadingAuth, loginWithToken } = useApp();

  const redirectTo = getSafeRedirect(searchParams.get("redirect"));

  const [email, setEmail] = useState("");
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
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Email and password are required");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await apiFetch<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: trimmedEmail,
          password,
        }),
      });
      await loginWithToken(res.token, res.user);
      toast.success(`Welcome back, ${res.user.full_name}`);
      router.replace(redirectTo);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Unable to sign in right now";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFillDemo = () => {
    setEmail("demo@gazu.com");
    setPassword("password");
    setError(null);
  };

  return (
    <div className="bg-[#F7F6F3] py-14 sm:py-20">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-md border border-[#E5E4E0] bg-white p-8 sm:p-10">
          <p className="text-[10px] font-medium tracking-[0.2em] text-[#666666] uppercase">
            GAZU MEMBER ACCESS
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-[0.14em] text-[#111111] uppercase">
            SIGN IN
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#666666]">
            Access your saved bag, wishlist, addresses, and order history.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
              >
                EMAIL ADDRESS
              </label>
              <input
                id="login-email"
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
                htmlFor="login-password"
                className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
              >
                PASSWORD
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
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
              {isSubmitting ? "SIGNING IN..." : "SIGN IN"}
            </button>
          </form>

          <div className="mt-4">
            <button
              type="button"
              onClick={handleFillDemo}
              className="flex h-9 w-full cursor-pointer items-center justify-center rounded-none border border-[#E5E4E0] bg-[#F3F2EE] text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-colors hover:border-[#111111]"
            >
              FILL DEMO ACCOUNT
            </button>
          </div>

          <div className="mt-6 border-t border-[#E5E4E0] pt-5 text-center text-xs text-[#666666]">
            <span>New to GAZU? </span>
            <Link
              href={
                redirectTo !== "/account"
                  ? `/register?redirect=${encodeURIComponent(redirectTo)}`
                  : "/register"
              }
              className="border-b border-[#111111] pb-0.5 font-semibold tracking-[0.12em] text-[#111111] uppercase hover:opacity-70"
            >
              CREATE ACCOUNT
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-[#F7F6F3] py-14 sm:py-20">
          <div className="mx-auto max-w-md px-4">
            <Skeleton className="h-[420px] w-full rounded-none bg-[#EAE9E4]" />
          </div>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
