import Link from "next/link";
import { Icon } from "@/components/ui/icon";

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-text">
      <Icon name="chevronLeft" className="h-4 w-4" />
      {children}
    </Link>
  );
}
