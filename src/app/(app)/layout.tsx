import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { requireAdmin } from "@/lib/auth/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  return <AppShell username={admin.username}>{children}</AppShell>;
}
