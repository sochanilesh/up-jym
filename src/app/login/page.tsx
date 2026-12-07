import type { Metadata } from "next";
import Image from "next/image";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      {/* Soft blue glow behind the card */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/3 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-3xl"
      />

      <div className="relative w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Image
            src="/brand/logo-ico.png"
            alt="BodyFitness Gym"
            width={160}
            height={160}
            priority
            className="h-36 w-36 object-contain sm:h-40 sm:w-40"
          />
          <p className="mt-4 font-display text-4xl font-bold uppercase leading-none tracking-wide">
            BodyFitness <span className="text-primary">Gym</span>
          </p>
          <h1 className="mt-3 text-sm font-semibold uppercase tracking-[0.2em] text-muted">
            Admin sign in
          </h1>
        </div>

        <div className="rounded-card border border-border bg-surface p-6 shadow-2xl shadow-black/40 sm:p-7">
          <LoginForm next={typeof next === "string" ? next : undefined} />
        </div>

        <p className="mt-6 text-center text-xs text-muted">
          Staff access only. Contact the gym owner if you need an account.
        </p>
      </div>
    </main>
  );
}
