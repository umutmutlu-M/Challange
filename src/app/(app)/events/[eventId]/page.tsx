import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui";
import { EventDetail } from "./event-detail";

export default function EventPage() {
  return (
    <Suspense fallback={<ListSkeleton rows={3} height={160} />}>
      <EventDetail />
    </Suspense>
  );
}
