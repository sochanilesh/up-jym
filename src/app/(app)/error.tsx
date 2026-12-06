"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Card>
      <EmptyState
        icon="alert"
        title="Something went wrong"
        description="This page couldn't load. Try again, and if it keeps happening check the server logs."
        className="py-16"
        action={<Button onClick={reset}>Try again</Button>}
      />
    </Card>
  );
}
