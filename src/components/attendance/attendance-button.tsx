"use client";

import { useActionState, useState } from "react";
import type { AttendanceActionState } from "@/app/(app)/attendance/actions";
import { Button } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

type Action = (state: AttendanceActionState, formData: FormData) => Promise<AttendanceActionState>;

/**
 * A one-button form for check-in / check-out / remove. `confirm` turns it into
 * a two-step button (first click asks "Sure?"). Errors show under the button.
 */
export function AttendanceButton({
  action,
  returnTo,
  label,
  pendingLabel,
  icon,
  variant = "primary",
  confirm,
  className,
}: {
  action: Action;
  returnTo: string;
  label: string;
  pendingLabel: string;
  icon?: IconName;
  variant?: "primary" | "soft" | "softDanger" | "outline" | "secondary" | "ghost" | "danger";
  confirm?: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [asking, setAsking] = useState(false);

  if (confirm && !asking) {
    return (
      <Button type="button" size="sm" variant={variant} className={className} onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  }

  return (
    <form action={formAction} className={cn("flex flex-col items-end gap-1", className)}>
      <input type="hidden" name="returnTo" value={returnTo} />
      <div className="flex items-center gap-2">
        {asking && (
          <Button type="button" size="sm" variant="ghost" onClick={() => setAsking(false)} disabled={pending}>
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          size="sm"
          variant={asking ? "danger" : variant}
          loading={pending}
          icon={icon && !pending ? <Icon name={icon} className="h-4 w-4" /> : undefined}
        >
          {pending ? pendingLabel : asking ? confirm : label}
        </Button>
      </div>
      {state.error && <p className="max-w-56 text-right text-xs text-danger">{state.error}</p>}
    </form>
  );
}
