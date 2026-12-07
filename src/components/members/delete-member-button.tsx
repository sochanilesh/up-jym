"use client";

import { useActionState, useState } from "react";
import type { DeleteState } from "@/app/(app)/members/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

/** Two-step delete: the first click asks for confirmation inline. */
export function DeleteMemberButton({
  name,
  action,
}: {
  name: string;
  action: (state: DeleteState, formData: FormData) => Promise<DeleteState>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState(action, {});

  if (!confirming) {
    return (
      <Button variant="danger" onClick={() => setConfirming(true)} icon={<Icon name="trash" className="h-4 w-4" />}>
        Delete
      </Button>
    );
  }

  return (
    <form action={formAction} className="w-full space-y-3 rounded-card border border-danger/30 bg-danger/10 p-4">
      <p className="text-sm">
        Delete <strong>{name}</strong> permanently? Their row is removed from the Members sheet. Their fee and attendance records are kept for your history. This can&apos;t be undone.
      </p>
      {state.error && <Alert tone="danger">{state.error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" variant="danger" size="sm" loading={pending}>
          {pending ? "Deleting…" : "Yes, delete"}
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={() => setConfirming(false)} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
