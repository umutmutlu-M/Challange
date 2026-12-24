import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui";
import { EventsView } from "./events-view";

export const metadata: Metadata = { title: "Etkinlikler" };

export default function EventsPage() {
  return (
    <Suspense fallback={<ListSkeleton rows={4} height={130} />}>
      <EventsView />
    </Suspense>
  );
}
