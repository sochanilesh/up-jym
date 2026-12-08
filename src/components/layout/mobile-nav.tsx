"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { NavLinks } from "./nav-links";

/**
 * Top bar + slide-in drawer for screens below the `lg` breakpoint.
 * The drawer and overlay are siblings of the header (not children) because
 * the header's backdrop blur would otherwise trap `position: fixed` inside it.
 * `brand` and `account` are server-rendered and passed in as slots.
 */
export function MobileNav({ brand, account }: { brand: ReactNode; account: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close the drawer whenever the route changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-bg/60 px-4 py-3 backdrop-blur-xl lg:hidden">
        {brand}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="grid h-10 w-10 place-items-center rounded-control border border-border bg-surface text-text"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="mobile-drawer"
        >
          <Icon name="menu" />
        </button>
      </header>

      <div
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity lg:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setOpen(false)}
        aria-hidden
      />

      <aside
        id="mobile-drawer"
        className={`fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] flex-col border-r border-border bg-surface/90 backdrop-blur-xl px-4 py-5 shadow-2xl shadow-black/50 transition-transform duration-200 lg:hidden ${open ? "translate-x-0" : "-translate-x-full"}`}
        aria-label="Navigation"
        aria-hidden={!open}
        inert={!open}
      >
        <div className="mb-8 flex items-center justify-between">
          {brand}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid h-9 w-9 place-items-center rounded-control text-muted hover:bg-surface-hover hover:text-text"
            aria-label="Close menu"
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="-ml-4 flex-1 overflow-y-auto pl-4">
          <NavLinks onNavigate={() => setOpen(false)} />
        </div>
        <div className="pt-4">{account}</div>
      </aside>
    </>
  );
}
