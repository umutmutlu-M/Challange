import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui";
import { PersonDetail } from "./person-detail";

export default function PersonPage() {
  return (
    <Suspense fallback={<ListSkeleton rows={3} height={140} />}>
      <PersonDetail />
    </Suspense>
  );
}
