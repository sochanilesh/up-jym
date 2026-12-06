import type { IconName } from "@/components/ui/icon";

export type NavItem = { href: string; label: string; icon: IconName };

export const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/members", label: "Members", icon: "members" },
  { href: "/attendance", label: "Attendance", icon: "attendance" },
  { href: "/fees", label: "Fees", icon: "fees" },
  { href: "/coaches", label: "Coaches", icon: "coaches" },
  { href: "/settings", label: "Settings", icon: "settings" },
];

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
