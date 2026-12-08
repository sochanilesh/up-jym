import type { ReactNode } from "react";
import { AccountMenu } from "./account-menu";
import { Brand } from "./brand";
import { MobileNav } from "./mobile-nav";
import { NavLinks } from "./nav-links";

export function AppShell({ username, children }: { username: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col rounded-none border-y-0 border-l-0 glass px-4 py-6 lg:flex">
        <div className="mb-10 px-1">
          <Brand />
        </div>
        <div className="flex-1 overflow-y-auto pl-4 -ml-4">
          <NavLinks />
        </div>
        <AccountMenu username={username} />
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* Mobile / tablet top bar + drawer */}
        <MobileNav brand={<Brand />} account={<AccountMenu username={username} />} />

        <main className="w-full max-w-[1680px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {/* Re-keyed per page by Next, so each page eases in */}
          <div className="animate-page">{children}</div>
        </main>
      </div>
    </div>
  );
}
