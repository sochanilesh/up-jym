import { logout } from "@/app/login/actions";
import { Icon } from "@/components/ui/icon";

export function AccountMenu({ username }: { username: string }) {
  const initial = username.charAt(0).toUpperCase() || "A";
  return (
    <div className="flex items-center gap-3 rounded-card border border-border bg-bg/60 p-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary font-display text-lg font-bold text-primary-ink">
        {initial}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{username}</p>
        <p className="text-xs text-muted">Administrator</p>
      </div>
      <form action={logout}>
        <button
          type="submit"
          className="grid h-9 w-9 place-items-center rounded-control text-muted transition-colors hover:bg-surface-hover hover:text-danger"
          aria-label="Sign out"
          title="Sign out"
        >
          <Icon name="logout" className="h-[18px] w-[18px]" />
        </button>
      </form>
    </div>
  );
}
