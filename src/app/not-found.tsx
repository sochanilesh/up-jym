import { LinkButton } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <p className="font-display text-7xl font-bold text-primary">404</p>
      <h1 className="mt-2 font-display text-2xl font-bold uppercase tracking-wide">Page not found</h1>
      <p className="mt-2 text-sm text-muted">That page doesn&apos;t exist or has moved.</p>
      <LinkButton href="/dashboard" className="mt-6">
        Go to dashboard
      </LinkButton>
    </main>
  );
}
