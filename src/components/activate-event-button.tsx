"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { activateEventAction } from "@/app/events/actions";
import { Button } from "@/components/ui/button";

export function ActivateEventButton({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleActivate() {
    startTransition(async () => {
      const result = await activateEventAction(eventId);
      if (result.ok) {
        router.refresh();
      }
    });
  }

  return (
    <Button
      type="button"
      size="sm"
      className="gap-1.5"
      onClick={handleActivate}
      disabled={isPending}
    >
      <CheckCircle2 className="size-4" />
      {isPending ? "Mengaktifkan..." : "Aktifkan Event"}
    </Button>
  );
}
