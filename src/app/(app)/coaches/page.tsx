import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/layout/module-placeholder";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Coaches" };

export default async function CoachesPage() {
  await requireAdmin();
  return (
    <ModulePlaceholder
      title="Coaches"
      description="Coach contacts, availability and member assignments."
      icon="coaches"
      emptyTitle="Coming soon: coach availability"
      emptyDescription="A simple coach list with available days and time slots is planned for a later step."
    />
  );
}
